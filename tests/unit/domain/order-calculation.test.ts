
import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";

import { CurrencyCode } from "../../../src/domain/currency.js";
import { calculateOrderFinancials } from "../../../src/domain/order-calculation.js";
import type { OrderWithItems } from "../../../src/domain/order.js";

import { loadFixture } from "../../helpers/fixture-loader.js";
import { createOrder } from "../../helpers/order-factory.js";

describe("calculateOrderFinancials", () => {
  it("should calculate order financials with line-level discounts and different tax rates", () => {
    const orderFixtureData = loadFixture<
      Omit<OrderWithItems, "orderDate"> & {
        orderDate: string;
      }
    >("order-with-discount.json");

    const orderFixture: OrderWithItems = {
      ...orderFixtureData,
      orderDate: new Date(orderFixtureData.orderDate)
    };

    const result = calculateOrderFinancials(orderFixture);

    expect(result.grossAmount).toBe("1050.00");
    expect(result.discountAmount).toBe("105.00");
    expect(result.taxableAmount).toBe("945.00");
    expect(result.taxAmount).toBe("184.50");
    expect(result.totalAmount).toBe("1129.50");

    expect(result.lines).toHaveLength(2);

    expect(result.lines[0]).toMatchObject({
      grossAmount: "1000.00",
      discountAmount: "100.00",
      taxableAmount: "900.00",
      taxAmount: "180.00",
      totalAmount: "1080.00"
    });

    expect(result.lines[1]).toMatchObject({
      grossAmount: "50.00",
      discountAmount: "5.00",
      taxableAmount: "45.00",
      taxAmount: "4.50",
      totalAmount: "49.50"
    });
  });

  it("should calculate order without discount", () => {
    const order = createOrder("0", [
      {
        orderItemId: "1",
        orderId: "1001",
        productId: "101",
        quantity: 1,
        unitPrice: "100.00",
        taxRate: "20",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    const result = calculateOrderFinancials(order);

    expect(result.grossAmount).toBe("100.00");
    expect(result.discountAmount).toBe("0.00");
    expect(result.taxableAmount).toBe("100.00");
    expect(result.taxAmount).toBe("20.00");
    expect(result.totalAmount).toBe("120.00");
  });

  it("should calculate zero total when discount is 100 percent", () => {
    const order = createOrder("100", [
      {
        orderItemId: "1",
        orderId: "1001",
        productId: "101",
        quantity: 2,
        unitPrice: "100.00",
        taxRate: "20",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    const result = calculateOrderFinancials(order);

    expect(result.grossAmount).toBe("200.00");
    expect(result.discountAmount).toBe("200.00");
    expect(result.taxableAmount).toBe("0.00");
    expect(result.taxAmount).toBe("0.00");
    expect(result.totalAmount).toBe("0.00");
  });

  it("should calculate JPY without decimal places", () => {
    const order = createOrder(
      "0",
      [
        {
          orderItemId: "1",
          orderId: "1001",
          productId: "101",
          quantity: 1,
          unitPrice: "1000",
          taxRate: "10",
          currencyCode: CurrencyCode.JPY
        }
      ],
      CurrencyCode.JPY
    );

    const result = calculateOrderFinancials(order);

    expect(result.grossAmount).toBe("1000");
    expect(result.taxAmount).toBe("100");
    expect(result.totalAmount).toBe("1100");
  });

  it("should round discount independently for each order line", () => {
    const order = createOrder("10", [
      {
        orderItemId: "1",
        orderId: "1001",
        productId: "101",
        quantity: 1,
        unitPrice: "0.05",
        taxRate: "0",
        currencyCode: CurrencyCode.EUR
      },
      {
        orderItemId: "2",
        orderId: "1001",
        productId: "102",
        quantity: 1,
        unitPrice: "0.05",
        taxRate: "0",
        currencyCode: CurrencyCode.EUR
      },
      {
        orderItemId: "3",
        orderId: "1001",
        productId: "103",
        quantity: 1,
        unitPrice: "0.05",
        taxRate: "0",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    const result = calculateOrderFinancials(order);

    expect(result.grossAmount).toBe("0.15");
    expect(result.discountAmount).toBe("0.03");

    expect(
      result.lines.map((line) => line.discountAmount)
    ).toEqual([
      "0.01",
      "0.01",
      "0.01"
    ]);
  });

  it("should reject an order without items", () => {
    const order = createOrder("10", []);

    expect(() => calculateOrderFinancials(order)).toThrow(
      "Order must contain at least one item."
    );
  });

  it("should never allocate a negative discount to an order line", () => {
    const order = createOrder("10", [
      {
        orderItemId: "1",
        orderId: "1001",
        productId: "101",
        quantity: 1,
        unitPrice: "0.05",
        taxRate: "0",
        currencyCode: CurrencyCode.EUR
      },
      {
        orderItemId: "2",
        orderId: "1001",
        productId: "102",
        quantity: 1,
        unitPrice: "0.05",
        taxRate: "0",
        currencyCode: CurrencyCode.EUR
      },
      {
        orderItemId: "3",
        orderId: "1001",
        productId: "103",
        quantity: 1,
        unitPrice: "0.05",
        taxRate: "0",
        currencyCode: CurrencyCode.EUR
      },
      {
        orderItemId: "4",
        orderId: "1001",
        productId: "104",
        quantity: 1,
        unitPrice: "0.05",
        taxRate: "0",
        currencyCode: CurrencyCode.EUR
      }
    ]);

    const result = calculateOrderFinancials(order);

    expect(
      result.lines.every((line) =>
        new Decimal(line.discountAmount).greaterThanOrEqualTo(0)
      )
    ).toBe(true);

    const lineDiscountTotal = result.lines.reduce(
      (total, line) => total.plus(line.discountAmount),
      new Decimal(0)
    );

    expect(lineDiscountTotal.eq(result.discountAmount)).toBe(true);

    expect(
      result.lines.map((line) => line.discountAmount)
    ).toEqual([
      "0.01",
      "0.01",
      "0.01",
      "0.01"
    ]);

    expect(result.discountAmount).toBe("0.04");
  });
});
