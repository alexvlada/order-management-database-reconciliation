
export enum CurrencyCode {
  EUR = "EUR",
  USD = "USD",
  RSD = "RSD",
  JPY = "JPY"
}

export const CURRENCY_DECIMAL_PLACES: Record<CurrencyCode, number> = {
  [CurrencyCode.EUR]: 2,
  [CurrencyCode.USD]: 2,
  [CurrencyCode.RSD]: 2,
  [CurrencyCode.JPY]: 0
};

export const ROUNDING_MODE = "ROUND_HALF_UP" as const;

export function getCurrencyDecimalPlaces(
  currencyCode: CurrencyCode
): number {
  return CURRENCY_DECIMAL_PLACES[currencyCode];
}
