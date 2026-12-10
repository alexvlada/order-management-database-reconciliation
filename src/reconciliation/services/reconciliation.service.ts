import { toDecimal } from "../../domain/money.js";

import { calculateOrderFinancials } from "../../domain/order-calculation.js";

import type { OrderWithItems } from "../../domain/order.js";

import {
  ReconciliationEntity,
  ReconciliationField,
  type FieldDifference,
} from "../../domain/reconciliation.js";

import type { TargetOrderWithLines } from "../repositories/target-reconciliation.repository.js";

function mapOrderStatus(sourceStatus: string): string {
  const statusMapping: Record<string, string> = {
    NEW: "PENDING",
    PROCESSING: "IN_PROGRESS",
    SHIPPED: "COMPLETED",
    CANCELLED: "CANCELLED",
  };

  const mappedStatus = statusMapping[sourceStatus];

  if (!mappedStatus) {
    throw new Error(
      `Unsupported source order status: ${sourceStatus}`
    );
  }

  return mappedStatus;
}

function addDifference(
  differences: FieldDifference[],
  field: ReconciliationField,
  sourceValue: string | number,
  targetValue: string | number
): void {
  differences.push({
    entity: ReconciliationEntity.ORDER,
    sourceOrderItemId: null,
    field,
    sourceValue,
    targetValue,
  });
}

function compareDecimal(
  differences: FieldDifference[],
  field: ReconciliationField,
  sourceValue: string,
  targetValue: string
): void {
  if (!toDecimal(sourceValue).equals(toDecimal(targetValue))) {
    addDifference(
      differences,
      field,
      sourceValue,
      targetValue
    );
  }
}

export function compareOrderHeader(
  sourceOrder: OrderWithItems,
  targetOrder: TargetOrderWithLines
): FieldDifference[] {
  const differences: FieldDifference[] = [];

  const financials = calculateOrderFinancials(sourceOrder);

  // Order date
  if (
    sourceOrder.orderDate.getTime() !==
    targetOrder.orderTimestamp.getTime()
  ) {
    addDifference(
      differences,
      ReconciliationField.ORDER_DATE,
      sourceOrder.orderDate.toISOString(),
      targetOrder.orderTimestamp.toISOString()
    );
  }

  // Order status
  const expectedStatus = mapOrderStatus(sourceOrder.status);

  if (expectedStatus !== targetOrder.orderStatus) {
    addDifference(
      differences,
      ReconciliationField.ORDER_STATUS,
      expectedStatus,
      targetOrder.orderStatus
    );
  }

  // Currency
  if (sourceOrder.currencyCode !== targetOrder.currency) {
    addDifference(
      differences,
      ReconciliationField.CURRENCY_CODE,
      sourceOrder.currencyCode,
      targetOrder.currency
    );
  }

  // Discount percentage
  compareDecimal(
    differences,
    ReconciliationField.DISCOUNT_PERCENT,
    sourceOrder.discountPercent,
    targetOrder.discountPercent
  );

  // Shipping address
  if (sourceOrder.shippingAddress !== targetOrder.shippingAddress) {
    addDifference(
      differences,
      ReconciliationField.SHIPPING_ADDRESS,
      sourceOrder.shippingAddress,
      targetOrder.shippingAddress
    );
  }

  // Order financials
  compareDecimal(
    differences,
    ReconciliationField.GROSS_AMOUNT,
    financials.grossAmount,
    targetOrder.grossAmount
  );

  compareDecimal(
    differences,
    ReconciliationField.DISCOUNT_AMOUNT,
    financials.discountAmount,
    targetOrder.discountAmount
  );

  compareDecimal(
    differences,
    ReconciliationField.TAXABLE_AMOUNT,
    financials.taxableAmount,
    targetOrder.taxableAmount
  );

  compareDecimal(
    differences,
    ReconciliationField.TAX_AMOUNT,
    financials.taxAmount,
    targetOrder.taxAmount
  );

  compareDecimal(
    differences,
    ReconciliationField.TOTAL_AMOUNT,
    financials.totalAmount,
    targetOrder.totalAmount
  );

  // Order items count
  if (sourceOrder.items.length !== targetOrder.lines.length) {
    addDifference(
      differences,
      ReconciliationField.ORDER_ITEMS_COUNT,
      sourceOrder.items.length,
      targetOrder.lines.length
    );
  }

  return differences;
}

function addItemDifference(
  differences: FieldDifference[],
  sourceOrderItemId: string,
  field: ReconciliationField,
  sourceValue: string | number | null,
  targetValue: string | number | null
): void {
  differences.push({
    entity: ReconciliationEntity.ORDER_ITEM,
    sourceOrderItemId,
    field,
    sourceValue,
    targetValue,
  });
}

function compareItemDecimal(
  differences: FieldDifference[],
  sourceOrderItemId: string,
  field: ReconciliationField,
  sourceValue: string,
  targetValue: string
): void {
  if (!toDecimal(sourceValue).equals(toDecimal(targetValue))) {
    addItemDifference(
      differences,
      sourceOrderItemId,
      field,
      sourceValue,
      targetValue
    );
  }
}

export function compareOrderLines(
  sourceOrder: OrderWithItems,
  targetOrder: TargetOrderWithLines
): FieldDifference[] {
  const differences: FieldDifference[] = [];

  const financials = calculateOrderFinancials(sourceOrder);

  const sourceFinancials = new Map(
    financials.lines.map((line) => [line.orderItemId, line])
  );

  const targetLines = new Map(
    targetOrder.lines.map((line) => [line.sourceOrderItemId, line])
  );

  const sourceItemIds = new Set(
    sourceOrder.items.map((item) => item.orderItemId)
  );

  for (const sourceItem of sourceOrder.items) {
    const targetLine = targetLines.get(sourceItem.orderItemId);
    const lineFinancials = sourceFinancials.get(sourceItem.orderItemId);

    if (!lineFinancials) {
      throw new Error(
        `Financial data not found for source order item ${sourceItem.orderItemId}`
      );
    }

    // Source item does not exist in Target.
    if (!targetLine) {
      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.PRODUCT_ID,
        sourceItem.productId,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.QUANTITY,
        sourceItem.quantity,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.UNIT_PRICE,
        sourceItem.unitPrice,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.TAX_RATE,
        sourceItem.taxRate,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.ITEM_GROSS_AMOUNT,
        lineFinancials.grossAmount,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.ITEM_DISCOUNT_AMOUNT,
        lineFinancials.discountAmount,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.ITEM_TAXABLE_AMOUNT,
        lineFinancials.taxableAmount,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.ITEM_TAX_AMOUNT,
        lineFinancials.taxAmount,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.ITEM_TOTAL_AMOUNT,
        lineFinancials.totalAmount,
        null
      );

      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.ITEM_CURRENCY_CODE,
        sourceItem.currencyCode,
        null
      );

      continue;
    }

    // Product ID
    if (sourceItem.productId !== targetLine.sourceProductId) {
      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.PRODUCT_ID,
        sourceItem.productId,
        targetLine.sourceProductId
      );
    }

    // Quantity
    if (sourceItem.quantity !== targetLine.quantity) {
      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.QUANTITY,
        sourceItem.quantity,
        targetLine.quantity
      );
    }

    // Unit price
    compareItemDecimal(
      differences,
      sourceItem.orderItemId,
      ReconciliationField.UNIT_PRICE,
      sourceItem.unitPrice,
      targetLine.unitPrice
    );

    // Tax rate
    compareItemDecimal(
      differences,
      sourceItem.orderItemId,
      ReconciliationField.TAX_RATE,
      sourceItem.taxRate,
      targetLine.taxRate
    );

    // Financial values
    compareItemDecimal(
      differences,
      sourceItem.orderItemId,
      ReconciliationField.ITEM_GROSS_AMOUNT,
      lineFinancials.grossAmount,
      targetLine.grossAmount
    );

    compareItemDecimal(
      differences,
      sourceItem.orderItemId,
      ReconciliationField.ITEM_DISCOUNT_AMOUNT,
      lineFinancials.discountAmount,
      targetLine.discountAmount
    );

    compareItemDecimal(
      differences,
      sourceItem.orderItemId,
      ReconciliationField.ITEM_TAXABLE_AMOUNT,
      lineFinancials.taxableAmount,
      targetLine.taxableAmount
    );

    compareItemDecimal(
      differences,
      sourceItem.orderItemId,
      ReconciliationField.ITEM_TAX_AMOUNT,
      lineFinancials.taxAmount,
      targetLine.taxAmount
    );

    compareItemDecimal(
      differences,
      sourceItem.orderItemId,
      ReconciliationField.ITEM_TOTAL_AMOUNT,
      lineFinancials.totalAmount,
      targetLine.totalAmount
    );

    // Currency
    if (sourceItem.currencyCode !== targetLine.currency) {
      addItemDifference(
        differences,
        sourceItem.orderItemId,
        ReconciliationField.ITEM_CURRENCY_CODE,
        sourceItem.currencyCode,
        targetLine.currency
      );
    }
  }

  // Target items that do not exist in Source.
  for (const targetLine of targetOrder.lines) {
    if (sourceItemIds.has(targetLine.sourceOrderItemId)) {
      continue;
    }

    const sourceOrderItemId = targetLine.sourceOrderItemId;

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.PRODUCT_ID,
      null,
      targetLine.sourceProductId
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.QUANTITY,
      null,
      targetLine.quantity
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.UNIT_PRICE,
      null,
      targetLine.unitPrice
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.TAX_RATE,
      null,
      targetLine.taxRate
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.ITEM_GROSS_AMOUNT,
      null,
      targetLine.grossAmount
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.ITEM_DISCOUNT_AMOUNT,
      null,
      targetLine.discountAmount
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.ITEM_TAXABLE_AMOUNT,
      null,
      targetLine.taxableAmount
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.ITEM_TAX_AMOUNT,
      null,
      targetLine.taxAmount
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.ITEM_TOTAL_AMOUNT,
      null,
      targetLine.totalAmount
    );

    addItemDifference(
      differences,
      sourceOrderItemId,
      ReconciliationField.ITEM_CURRENCY_CODE,
      null,
      targetLine.currency
    );
  }

  return differences;
}