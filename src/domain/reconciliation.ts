
export enum ReconciliationStatus {
  MATCHED = "MATCHED",
  MISMATCHED = "MISMATCHED"
}

export enum ReconciliationEntity {
  ORDER = "ORDER",
  ORDER_ITEM = "ORDER_ITEM"
}

export enum ReconciliationField {
  // Order header
  ORDER_DATE = "ORDER_DATE",
  ORDER_STATUS = "ORDER_STATUS",
  CURRENCY_CODE = "CURRENCY_CODE",
  DISCOUNT_PERCENT = "DISCOUNT_PERCENT",
  SHIPPING_ADDRESS = "SHIPPING_ADDRESS",
  GROSS_AMOUNT = "GROSS_AMOUNT",
  DISCOUNT_AMOUNT = "DISCOUNT_AMOUNT",
  TAXABLE_AMOUNT = "TAXABLE_AMOUNT",
  TAX_AMOUNT = "TAX_AMOUNT",
  TOTAL_AMOUNT = "TOTAL_AMOUNT",
  ORDER_ITEMS_COUNT = "ORDER_ITEMS_COUNT",

  // Order items
  PRODUCT_ID = "PRODUCT_ID",
  QUANTITY = "QUANTITY",
  UNIT_PRICE = "UNIT_PRICE",
  TAX_RATE = "TAX_RATE",
  ITEM_GROSS_AMOUNT = "ITEM_GROSS_AMOUNT",
  ITEM_DISCOUNT_AMOUNT = "ITEM_DISCOUNT_AMOUNT",
  ITEM_TAXABLE_AMOUNT = "ITEM_TAXABLE_AMOUNT",
  ITEM_TAX_AMOUNT = "ITEM_TAX_AMOUNT",
  ITEM_TOTAL_AMOUNT = "ITEM_TOTAL_AMOUNT",
  ITEM_CURRENCY_CODE = "ITEM_CURRENCY_CODE"
}

export interface FieldDifference {
  entity: ReconciliationEntity;
  sourceOrderItemId: string | null;
  field: ReconciliationField;
  sourceValue: string | number | null;
  targetValue: string | number | null;
}

export interface OrderReconciliationResult {
  orderId: string;
  status: ReconciliationStatus;
  differences: FieldDifference[];
  checkedAt: Date;
}

export interface ReconciliationSummary {
  totalOrders: number;
  matchedOrders: number;
  mismatchedOrders: number;
  startedAt: Date;
  finishedAt: Date;
  results: OrderReconciliationResult[];
}
