import { Decimal } from "decimal.js";

import {
  CurrencyCode,
  getCurrencyDecimalPlaces
} from "./currency.js";

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP
});

export function toDecimal(value: string | number): Decimal {
  return new Decimal(value);
}

export function roundMoney(
  amount: Decimal,
  currencyCode: CurrencyCode
): Decimal {
  return amount.toDecimalPlaces(
    getCurrencyDecimalPlaces(currencyCode),
    Decimal.ROUND_HALF_UP
  );
}

export function formatMoney(
  amount: Decimal,
  currencyCode: CurrencyCode
): string {
  return roundMoney(amount, currencyCode).toFixed(
    getCurrencyDecimalPlaces(currencyCode)
  );
}