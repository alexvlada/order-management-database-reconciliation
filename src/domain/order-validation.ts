
import { CurrencyCode } from "./currency.js";
import { OrderStatus } from "./order-status.js";
import type { OrderWithItems } from "./order.js";

export interface OrderValidationError {
  field: string;
  message: string;
}

export function validateOrder(
  order: OrderWithItems
): OrderValidationError[] {
  const errors: OrderValidationError[] = [];

  // Order identifiers
  if (!order.orderId.trim()) {
    errors.push({
      field: "orderId",
      message: "Order ID is required."
    });
  }

  if (!order.customerId.trim()) {
    errors.push({
      field: "customerId",
      message: "Customer ID is required."
    });
  }

  // Order date validation
  if (
    !(order.orderDate instanceof Date) ||
    Number.isNaN(order.orderDate.getTime())
  ) {
    errors.push({
      field: "orderDate",
      message: "Order date must be a valid date."
    });
  }

  // Order status validation
  if (!Object.values(OrderStatus).includes(order.status)) {
    errors.push({
      field: "status",
      message: "Unsupported order status."
    });
  }

  // Discount validation
  const discountPercent = Number(order.discountPercent);

  if (
    !order.discountPercent.trim() ||
    !Number.isFinite(discountPercent) ||
    discountPercent < 0 ||
    discountPercent > 100
  ) {
    errors.push({
      field: "discountPercent",
      message: "Discount must be a number between 0 and 100."
    });
  }

  // Currency validation
  if (
    !Object.values(CurrencyCode).includes(
      order.currencyCode as CurrencyCode
    )
  ) {
    errors.push({
      field: "currencyCode",
      message: "Unsupported order currency."
    });
  }

  // Order items validation
  if (order.items.length === 0) {
    errors.push({
      field: "items",
      message: "Order must contain at least one item."
    });

    return errors;
  }

  const seenOrderItemIds = new Set<string>();

  order.items.forEach((item, index) => {
    const prefix = `items[${index}]`;

    if (!item.orderItemId.trim()) {
      errors.push({
        field: `${prefix}.orderItemId`,
        message: "Order item ID is required."
      });
    }

    if (!item.productId.trim()) {
      errors.push({
        field: `${prefix}.productId`,
        message: "Product ID is required."
      });
    }

    if (item.orderId !== order.orderId) {
      errors.push({
        field: `${prefix}.orderId`,
        message: "Order item must belong to the current order."
      });
    }

    if (
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      errors.push({
        field: `${prefix}.quantity`,
        message: "Quantity must be a positive integer."
      });
    }

    if (seenOrderItemIds.has(item.orderItemId)) {
      errors.push({
        field: `${prefix}.orderItemId`,
        message: "Duplicate order item ID."
      });
    } else {
      seenOrderItemIds.add(item.orderItemId);
    }

    const unitPrice = Number(item.unitPrice);

    if (
      !item.unitPrice.trim() ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0
    ) {
      errors.push({
        field: `${prefix}.unitPrice`,
        message: "Unit price must be a non-negative number."
      });
    }

    const taxRate = Number(item.taxRate);

    if (
      !item.taxRate.trim() ||
      !Number.isFinite(taxRate) ||
      taxRate < 0
    ) {
      errors.push({
        field: `${prefix}.taxRate`,
        message: "Tax rate must be a non-negative number."
      });
    }

    if (item.currencyCode !== order.currencyCode) {
      errors.push({
        field: `${prefix}.currencyCode`,
        message: "Order item currency must match order currency."
      });
    }
  });

  return errors;
}
