
import { Decimal } from "decimal.js";

import { CurrencyCode } from "./currency.js";

import {
  OrderFinancials,
  OrderLineFinancials
} from "./order-financials.js";

import { OrderWithItems } from "./order.js";

import {
  formatMoney,
  roundMoney,
  toDecimal
} from "./money.js";

export function calculateOrderFinancials(
  order: OrderWithItems
): OrderFinancials {
  if (order.items.length === 0) {
    throw new Error("Order must contain at least one item.");
  }

  const currencyCode = order.currencyCode as CurrencyCode;
  const discountPercent = toDecimal(order.discountPercent);

  if (
    discountPercent.lessThan(0) ||
    discountPercent.greaterThan(100)
  ) {
    throw new Error("Discount percent must be between 0 and 100.");
  }

  // Step 1: Calculate financial values for every order line.
  const lines: OrderLineFinancials[] = order.items.map((item) => {
    const grossAmount = toDecimal(item.quantity).times(
      toDecimal(item.unitPrice)
    );

    const discountAmount = roundMoney(
      grossAmount.times(discountPercent).dividedBy(100),
      currencyCode
    );

    const taxableAmount = roundMoney(
      grossAmount.minus(discountAmount),
      currencyCode
    );

    const taxAmount = roundMoney(
      taxableAmount
        .times(toDecimal(item.taxRate))
        .dividedBy(100),
      currencyCode
    );

    const totalAmount = taxableAmount.plus(taxAmount);

    return {
      orderItemId: item.orderItemId,
      currencyCode,
      grossAmount: formatMoney(grossAmount, currencyCode),
      discountAmount: formatMoney(discountAmount, currencyCode),
      taxableAmount: formatMoney(taxableAmount, currencyCode),
      taxAmount: formatMoney(taxAmount, currencyCode),
      totalAmount: formatMoney(totalAmount, currencyCode)
    };
  });

  // Step 2: Aggregate line financials into order financials.
  const sumLines = (
    selector: (line: OrderLineFinancials) => string
  ) =>
    lines.reduce(
      (total, line) => total.plus(toDecimal(selector(line))),
      toDecimal(0)
    );

  const orderGross = sumLines((line) => line.grossAmount);
  const orderDiscount = sumLines((line) => line.discountAmount);
  const orderTaxable = sumLines((line) => line.taxableAmount);
  const orderTax = sumLines((line) => line.taxAmount);
  const orderTotal = sumLines((line) => line.totalAmount);

  return {
    orderId: order.orderId,
    currencyCode,
    grossAmount: formatMoney(orderGross, currencyCode),
    discountAmount: formatMoney(orderDiscount, currencyCode),
    taxableAmount: formatMoney(orderTaxable, currencyCode),
    taxAmount: formatMoney(orderTax, currencyCode),
    totalAmount: formatMoney(orderTotal, currencyCode),
    lines
  };
}
