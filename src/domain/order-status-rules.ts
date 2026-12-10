import {
  OrderStatus,
  TargetOrderStatus
} from "./order-status.js";

export const ORDER_STATUS_TRANSITIONS = {
  [OrderStatus.NEW]: [
    OrderStatus.PROCESSING,
    OrderStatus.CANCELLED
  ],
  [OrderStatus.PROCESSING]: [
    OrderStatus.SHIPPED,
    OrderStatus.CANCELLED
  ],
  [OrderStatus.SHIPPED]: [],
  [OrderStatus.CANCELLED]: []
} as const satisfies Record<OrderStatus, readonly OrderStatus[]>;

export const TARGET_STATUS_MAPPING = {
  [OrderStatus.NEW]: TargetOrderStatus.PENDING,
  [OrderStatus.PROCESSING]: TargetOrderStatus.IN_PROGRESS,
  [OrderStatus.SHIPPED]: TargetOrderStatus.COMPLETED,
  [OrderStatus.CANCELLED]: TargetOrderStatus.CANCELLED
} satisfies Record<OrderStatus, TargetOrderStatus>;

export function isOrderIncludedInFinancialAggregates(
  status: OrderStatus
): boolean {
  return status === OrderStatus.SHIPPED;
}

export function canTransitionOrderStatus(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus
): boolean {
  const allowedTransitions: readonly OrderStatus[] =
    ORDER_STATUS_TRANSITIONS[currentStatus];

  return allowedTransitions.includes(nextStatus);
}

export function isOrderEligibleForArchiving(
  status: OrderStatus
): boolean {
  return (
    status === OrderStatus.SHIPPED ||
    status === OrderStatus.CANCELLED
  );
}