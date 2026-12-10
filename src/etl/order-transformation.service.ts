
import type { OrderWithItems } from "../domain/order.js";

import { calculateOrderFinancials } from "../domain/order-calculation.js";
import { validateOrder } from "../domain/order-validation.js";
import { TARGET_STATUS_MAPPING } from "../domain/order-status-rules.js";

import type {
  TargetOrderDto,
  TargetOrderLineDto
} from "./dto/target-order.dto.js";

export function transformOrder(
  order: OrderWithItems
): TargetOrderDto {
  const validationErrors = validateOrder(order);

  if (validationErrors.length > 0) {
    const errorDetails = validationErrors
      .map((error) => `${error.field}: ${error.message}`)
      .join("; ");

    throw new Error(
      `Order ${order.orderId} validation failed: ${errorDetails}`
    );
  }

  const financials = calculateOrderFinancials(order);

  const financialsByItemId = new Map(
    financials.lines.map((line) => [
      line.orderItemId,
      line
    ])
  );

  const lines: TargetOrderLineDto[] = order.items.map(
    (item) => {
      const itemFinancials = financialsByItemId.get(
        item.orderItemId
      );

      if (!itemFinancials) {
        throw new Error(
          `Financial calculation missing for order item ${item.orderItemId}.`
        );
      }

      return {
        sourceOrderItemId: item.orderItemId,
        sourceProductId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate,

        grossAmount: itemFinancials.grossAmount,
        discountAmount: itemFinancials.discountAmount,
        taxableAmount: itemFinancials.taxableAmount,
        taxAmount: itemFinancials.taxAmount,
        totalAmount: itemFinancials.totalAmount,

        currency: itemFinancials.currencyCode
      };
    }
  );

  return {
    sourceOrderId: order.orderId,
    sourceCustomerId: order.customerId,
    orderTimestamp: order.orderDate,
    orderStatus: TARGET_STATUS_MAPPING[order.status],
    discountPercent: order.discountPercent,
    currency: financials.currencyCode,

    grossAmount: financials.grossAmount,
    discountAmount: financials.discountAmount,
    taxableAmount: financials.taxableAmount,
    taxAmount: financials.taxAmount,
    totalAmount: financials.totalAmount,

    shippingAddress: order.shippingAddress,
    lines
  };
}
