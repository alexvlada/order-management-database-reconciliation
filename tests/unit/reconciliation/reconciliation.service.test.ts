import { describe, expect, it } from "vitest";

import { CurrencyCode } from "../../../src/domain/currency.js";
import { calculateOrderFinancials } from "../../../src/domain/order-calculation.js";
import type { OrderWithItems } from "../../../src/domain/order.js";
import {
  ReconciliationEntity,
  ReconciliationField,
} from "../../../src/domain/reconciliation.js";
import {
  compareOrderHeader,
  compareOrderLines,
} from "../../../src/reconciliation/services/reconciliation.service.js";
import type {
  TargetOrderWithLines,
} from "../../../src/reconciliation/repositories/target-reconciliation.repository.js";

import { createOrder } from "../../helpers/order-factory.js";

function createSourceOrder(): OrderWithItems {
  return createOrder("10", [
    {
      orderItemId: "7001",
      orderId: "1001",
      productId: "101",
      quantity: 2,
      unitPrice: "100.00",
      taxRate: "20",
      currencyCode: CurrencyCode.EUR,
    },
    {
      orderItemId: "7002",
      orderId: "1001",
      productId: "102",
      quantity: 1,
      unitPrice: "50.00",
      taxRate: "10",
      currencyCode: CurrencyCode.EUR,
    },
  ]);
}

function createTargetOrder(
  sourceOrder: OrderWithItems
): TargetOrderWithLines {
  const financials = calculateOrderFinancials(sourceOrder);

  return {
    sourceOrderId: sourceOrder.orderId,
    orderTimestamp: sourceOrder.orderDate,
    orderStatus: "PENDING",
    discountPercent: sourceOrder.discountPercent,
    currency: sourceOrder.currencyCode,
    grossAmount: financials.grossAmount,
    discountAmount: financials.discountAmount,
    taxableAmount: financials.taxableAmount,
    taxAmount: financials.taxAmount,
    totalAmount: financials.totalAmount,
    shippingAddress: sourceOrder.shippingAddress,

    lines: sourceOrder.items.map((item, index) => {
      const line = financials.lines[index]!;

      return {
        sourceOrderItemId: item.orderItemId,
        sourceProductId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate,
        grossAmount: line.grossAmount,
        discountAmount: line.discountAmount,
        taxableAmount: line.taxableAmount,
        taxAmount: line.taxAmount,
        totalAmount: line.totalAmount,
        currency: item.currencyCode,
      };
    }),
  };
}

describe("compareOrderHeader", () => {

  it("should return no differences when source and target order headers match", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    const differences = compareOrderHeader(sourceOrder, targetOrder);

    expect(differences).toEqual([]);
  });

  it("should detect an order status difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.orderStatus = "COMPLETED";

    const differences = compareOrderHeader(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER,
        field: ReconciliationField.ORDER_STATUS,
        sourceValue: "PENDING",
        targetValue: "COMPLETED",
    });
  });

  it("should detect an order date difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.orderTimestamp = new Date("2026-11-03T11:00:00Z");

    const differences = compareOrderHeader(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER,
        field: ReconciliationField.ORDER_DATE,
        sourceValue: sourceOrder.orderDate.toISOString(),
        targetValue: targetOrder.orderTimestamp.toISOString(),
    });
  });

  it("should detect a total amount difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.totalAmount = "999.99";

    const differences = compareOrderHeader(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER,
        field: ReconciliationField.TOTAL_AMOUNT,
        sourceValue: calculateOrderFinancials(sourceOrder).totalAmount,
        targetValue: "999.99",
    });
  });

  it("should detect a currency difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.currency = "USD";

    const differences = compareOrderHeader(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER,
        field: ReconciliationField.CURRENCY_CODE,
        sourceValue: CurrencyCode.EUR,
        targetValue: "USD",
    });
  });

  it("should detect a discount percentage difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.discountPercent = "15";

    const differences = compareOrderHeader(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER,
        field: ReconciliationField.DISCOUNT_PERCENT,
        sourceValue: "10",
        targetValue: "15",
    });
  });

  it("should detect a shipping address difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.shippingAddress = "Novi Sad, Serbia";

    const differences = compareOrderHeader(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER,
        field: ReconciliationField.SHIPPING_ADDRESS,
        sourceValue: "Belgrade, Serbia",
        targetValue: "Novi Sad, Serbia",
    });
  });

  it("should detect an order items count difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines.pop();

    const differences = compareOrderHeader(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER,
        field: ReconciliationField.ORDER_ITEMS_COUNT,
        sourceValue: 2,
        targetValue: 1,
    });
  });

});

describe("compareOrderLines", () => {

  it("should return no differences when source and target order lines match", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toEqual([]);
  });

  it("should detect a product ID difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.sourceProductId = "999";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.PRODUCT_ID,
        sourceValue: "101",
        targetValue: "999",
    });
  });

  it("should detect a quantity difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.quantity = 5;

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.QUANTITY,
        sourceValue: 2,
        targetValue: 5,
    });
  });

  it("should detect a unit price difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.unitPrice = "150.00";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.UNIT_PRICE,
        sourceValue: "100.00",
        targetValue: "150.00",
    });
  });

  it("should detect a tax rate difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.taxRate = "10";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.TAX_RATE,
        sourceValue: "20",
        targetValue: "10",
    });
  });

  it("should detect an item gross amount difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.grossAmount = "250.00";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.ITEM_GROSS_AMOUNT,
        sourceValue: "200.00",
        targetValue: "250.00",
    });
  });

  it("should detect an item discount amount difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.discountAmount = "30.00";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.ITEM_DISCOUNT_AMOUNT,
        sourceValue: "20.00",
        targetValue: "30.00",
    });
  });

  it("should detect an item taxable amount difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.taxableAmount = "190.00";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.ITEM_TAXABLE_AMOUNT,
        sourceValue: "180.00",
        targetValue: "190.00",
    });
  });

  it("should detect an item tax amount difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.taxAmount = "40.00";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.ITEM_TAX_AMOUNT,
        sourceValue: "36.00",
        targetValue: "40.00",
    });
  });

  it("should detect an item total amount difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.totalAmount = "220.00";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.ITEM_TOTAL_AMOUNT,
        sourceValue: "216.00",
        targetValue: "220.00",
    });
  });

  it("should detect an item currency difference", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines[0]!.currency = "USD";

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatchObject({
        entity: ReconciliationEntity.ORDER_ITEM,
        sourceOrderItemId: "7001",
        field: ReconciliationField.ITEM_CURRENCY_CODE,
        sourceValue: "EUR",
        targetValue: "USD",
    });
  });

  it("should detect a missing target order line", () => {
    const sourceOrder = createSourceOrder();
    const targetOrder = createTargetOrder(sourceOrder);

    targetOrder.lines = targetOrder.lines.filter(
        line => line.sourceOrderItemId !== "7001"
    );

    const differences = compareOrderLines(sourceOrder, targetOrder);

    expect(differences).toHaveLength(10);
    expect(
        differences.every(
        difference => difference.sourceOrderItemId === "7001"
        )
    ).toBe(true);
  });

});