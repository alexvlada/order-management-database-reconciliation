import { TargetOrderStatus } from "../../domain/order-status.js";

export interface TargetOrderLineDto {
  sourceOrderItemId: string;
  sourceProductId: string;
  quantity: number;
  unitPrice: string;
  taxRate: string;

  grossAmount: string;
  discountAmount: string;
  taxableAmount: string;
  taxAmount: string;
  totalAmount: string;

  currency: string;
}

export interface TargetOrderDto {
  sourceOrderId: string;
  sourceCustomerId: string;
  orderTimestamp: Date;
  orderStatus: TargetOrderStatus;
  discountPercent: string;
  currency: string;

  grossAmount: string;
  discountAmount: string;
  taxableAmount: string;
  taxAmount: string;
  totalAmount: string;

  shippingAddress: string;
  lines: TargetOrderLineDto[];
}