import type { PoolClient } from "pg";

import type { OrderWithItems } from "../../domain/order.js";

import {
  findOrderWithItems,
  findArchivedOrderWithItems,
} from "../../infrastructure/database/repositories/source-order.repository.js";

export async function findSourceOrdersForReconciliation(
  client: PoolClient,
  orderIds: string[]
): Promise<OrderWithItems[]> {
  if (orderIds.length === 0) {
    return [];
  }

  const orders: OrderWithItems[] = [];

  for (const orderId of orderIds) {
    const activeOrder = await findOrderWithItems(client, orderId);

    if (activeOrder) {
      orders.push(activeOrder);
      continue;
    }

    const archivedOrder = await findArchivedOrderWithItems(
      client,
      orderId
    );

    if (archivedOrder) {
      orders.push(archivedOrder);
    }
  }

  return orders;
}