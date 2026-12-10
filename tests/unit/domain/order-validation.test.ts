
import { describe, it, expect } from "vitest";
import { validateOrder } from "../../../src/domain/order-validation.js";
import { CurrencyCode } from "../../../src/domain/currency.js";
import { createOrder } from "../../helpers/order-factory.js";
import type { OrderWithItems } from "../../../src/domain/order.js";
import { OrderStatus } from "../../../src/domain/order-status.js";

const validItems: OrderWithItems["items"] = [
  {
    orderItemId: "1",
    orderId: "1001",
    productId: "101",
    quantity: 2,
    unitPrice: "500.00",
    taxRate: "20",
    currencyCode: CurrencyCode.EUR
  }
];

const validItem = validItems[0]!;

describe("validateOrder", () => {
  it("should accept a valid order", () => {
    const order = createOrder("10", validItems);

    expect(validateOrder(order)).toEqual([]);
  });

  it("should reject an order without items", () => {
    const order = createOrder("10", []);

    expect(validateOrder(order)).toContainEqual({
      field: "items",
      message: "Order must contain at least one item."
    });
  });

  it("should reject a discount outside the allowed range", () => {
    const order = createOrder("101", validItems);

    expect(validateOrder(order)).toContainEqual({
      field: "discountPercent",
      message: "Discount must be a number between 0 and 100."
    });
  });

  it("should reject zero quantity", () => {
    const items = [{ ...validItem, quantity: 0 }];
    const order = createOrder("10", items);

    expect(validateOrder(order)).toContainEqual({
      field: "items[0].quantity",
      message: "Quantity must be a positive integer."
    });
  });

  it("should reject negative quantity", () => {
    const items = [{ ...validItem, quantity: -2 }];
    const order = createOrder("10", items);

    expect(validateOrder(order)).toContainEqual({
      field: "items[0].quantity",
      message: "Quantity must be a positive integer."
    });
  });

  it("should reject negative unit price", () => {
    const items = [{ ...validItem, unitPrice: "-10.00" }];
    const order = createOrder("10", items);

    expect(validateOrder(order)).toContainEqual({
      field: "items[0].unitPrice",
      message: "Unit price must be a non-negative number."
    });
  });

  it("should reject negative tax rate", () => {
    const items = [{ ...validItem, taxRate: "-5" }];
    const order = createOrder("10", items);

    expect(validateOrder(order)).toContainEqual({
      field: "items[0].taxRate",
      message: "Tax rate must be a non-negative number."
    });
  });

  it("should reject unsupported order currency", () => {
    const order = createOrder("10", validItems, "GBP" as CurrencyCode);

    expect(validateOrder(order)).toContainEqual({
      field: "currencyCode",
      message: "Unsupported order currency."
    });
  });

  it("should reject an item with a different currency", () => {
    const items = [{ ...validItem, currencyCode: CurrencyCode.USD }];
    const order = createOrder("10", items);

    expect(validateOrder(order)).toContainEqual({
      field: "items[0].currencyCode",
      message: "Order item currency must match order currency."
    });
  });

  it("should return multiple validation errors", () => {
    const items = [
      {
        ...validItem,
        quantity: 0,
        unitPrice: "-10",
        taxRate: "-5"
      }
    ];

    const order = createOrder("150", items);

    const errors = validateOrder(order);

    expect(errors).toHaveLength(4);
    expect(errors.map(error => error.field)).toEqual([
      "discountPercent",
      "items[0].quantity",
      "items[0].unitPrice",
      "items[0].taxRate"
    ]);
  });

  it("should reject an item belonging to a different order", () => {
    const items = [{ ...validItem, orderId: "9999" }];
    const order = createOrder("10", items);

    expect(validateOrder(order)).toContainEqual({
      field: "items[0].orderId",
      message: "Order item must belong to the current order."
    });
  });

  it("should reject duplicate order item IDs", () => {
    const items = [
      { ...validItem, orderItemId: "1" },
      { ...validItem, orderItemId: "1", productId: "102" }
    ];

    const order = createOrder("10", items);

    expect(validateOrder(order)).toContainEqual({
      field: "items[1].orderItemId",
      message: "Duplicate order item ID."
    });
  });

  it("should reject an invalid order date", () => {
    const order = createOrder("10", validItems);
    order.orderDate = new Date("invalid-date");

    expect(validateOrder(order)).toContainEqual({
      field: "orderDate",
      message: "Order date must be a valid date."
    });
  });

  it("should reject an unsupported order status", () => {
    const order = createOrder("10", validItems);
    order.status = "INVALID" as OrderStatus;

    expect(validateOrder(order)).toContainEqual({
      field: "status",
      message: "Unsupported order status."
    });
  });

});
