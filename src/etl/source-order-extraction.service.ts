
import type { OrderWithItems } from "../domain/order.js";

import { sourcePool } from "../infrastructure/database/database-connections.js";
import { findAllOrdersWithItems } from "../infrastructure/database/repositories/source-order.repository.js";
import { withTransaction } from "../infrastructure/database/transaction-manager.js";

export async function extractSourceOrders(): Promise<OrderWithItems[]> {
  return withTransaction(
    sourcePool,
    (client) => findAllOrdersWithItems(client),
    {
      isolationLevel: "REPEATABLE READ",
      readOnly: true,
    }
  );
}
