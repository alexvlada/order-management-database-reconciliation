import { CurrencyCode } from "../../src/domain/currency.js";
import { OrderStatus } from "../../src/domain/order-status.js";
import type { OrderWithItems } from "../../src/domain/order.js";

export function createOrder(
  discountPercent: string,
  items: OrderWithItems["items"],
  currencyCode: CurrencyCode = CurrencyCode.EUR
): OrderWithItems {
  return {
    orderId: "1001",
    customerId: "501",
    orderDate: new Date("2026-11-03T10:00:00Z"),
    status: OrderStatus.NEW,
    discountPercent,
    currencyCode,
    shippingAddress: "Belgrade, Serbia",
    items
  };
}