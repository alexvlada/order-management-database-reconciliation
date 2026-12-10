
import type { PoolClient } from "pg";

import type { OrderReconciliationResult } from "../../domain/reconciliation.js";

export async function saveReconciliationResults(
  client: PoolClient,
  results: OrderReconciliationResult[]
): Promise<void> {
  if (results.length === 0) {
    return;
  }

  for (const result of results) {
    await client.query(
      `
        INSERT INTO reconciliation_results (
          source_order_id,
          reconciliation_status,
          differences,
          checked_at
        )
        VALUES ($1, $2, $3::JSONB, $4)
      `,
      [
        result.orderId,
        result.status,
        JSON.stringify(result.differences),
        result.checkedAt,
      ]
    );
  }
}
