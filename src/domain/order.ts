
import { OrderStatus } from "./order-status.js";

export interface Order {
  orderId: string;
  customerId: string;
  orderDate: Date;
  status: OrderStatus;
  discountPercent: string;
  currencyCode: string;
  shippingAddress: string;
}

export interface OrderItem {
  orderItemId: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: string;
  taxRate: string;
  currencyCode: string;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
}
