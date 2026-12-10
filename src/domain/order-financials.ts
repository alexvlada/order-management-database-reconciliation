
export interface OrderLineFinancials {
  orderItemId: string;
  currencyCode: string;
  grossAmount: string;
  discountAmount: string;
  taxableAmount: string;
  taxAmount: string;
  totalAmount: string;
}

export interface OrderFinancials {
  orderId: string;
  currencyCode: string;
  grossAmount: string;
  discountAmount: string;
  taxableAmount: string;
  taxAmount: string;
  totalAmount: string;
  lines: OrderLineFinancials[];
}
