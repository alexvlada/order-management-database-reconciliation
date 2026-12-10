import { describe, expect, it } from "vitest";

import { runEtl } from "../../../src/etl/services/etl-orchestration.service.js";
import { extractSourceData } from "../../../src/etl/services/source-data-extraction.service.js";
import { targetPool } from "../../../src/infrastructure/database/database-connections.js";

describe("ETL Successful Execution", () => {
  it("should successfully transfer all source data to Target", async () => {
    const previousBatchResult = await targetPool.query(
      `
        SELECT COALESCE(MAX(batch_id), 0)::text AS batch_id
        FROM etl_batch_log
      `
    );

    const previousBatchId = previousBatchResult.rows[0].batch_id;

    const sourceData = await extractSourceData();
    const expectedTotalRecords =
      sourceData.customers.length +
      sourceData.products.length +
      sourceData.orders.length;
    const result = await runEtl();

    expect(result.customersProcessed).toBe(sourceData.customers.length);
    expect(result.productsProcessed).toBe(sourceData.products.length);
    expect(result.ordersProcessed).toBe(sourceData.orders.length);
    expect(result.ordersFailed).toBe(0);
    expect(result.errors).toHaveLength(0);

    const expectedOrderIds = sourceData.orders
      .map((order) => String(order.orderId))
      .sort();

    expect([...result.successfulOrderIds].sort()).toEqual(expectedOrderIds);

    const batchResult = await targetPool.query(
      `
        SELECT
          batch_status,
          total_records,
          processed_records,
          successful_records,
          failed_records,
          finished_at
        FROM etl_batch_log
        WHERE batch_id > $1
        ORDER BY batch_id DESC
        LIMIT 1
      `,
      [previousBatchId]
    );

    expect(batchResult.rows).toHaveLength(1);

    const batch = batchResult.rows[0];

    expect(batch.batch_status).toBe("COMPLETED");
    expect(batch.total_records).toBe(expectedTotalRecords);
    expect(batch.processed_records).toBe(expectedTotalRecords);
    expect(batch.successful_records).toBe(expectedTotalRecords);
    expect(batch.failed_records).toBe(0);
    expect(batch.finished_at).not.toBeNull();

    const errorResult = await targetPool.query(
      `
        SELECT COUNT(*)::int AS error_count
        FROM etl_error_log
        WHERE batch_id > $1
      `,
      [previousBatchId]
    );

    expect(errorResult.rows[0].error_count).toBe(0);

    const targetOrdersResult = await targetPool.query(
      `
        SELECT COUNT(*)::int AS order_count
        FROM sales_orders
        WHERE source_order_id = ANY($1::bigint[])
      `,
      [sourceData.orders.map((order) => Number(order.orderId))]
    );

    expect(targetOrdersResult.rows[0].order_count).toBe(sourceData.orders.length);
  });
});
