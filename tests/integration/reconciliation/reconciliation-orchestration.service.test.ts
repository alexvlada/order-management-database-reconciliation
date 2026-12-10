
import { describe, expect, it } from "vitest";

import { targetPool } from "../../../src/infrastructure/database/database-connections.js";
import {
  ReconciliationEntity,
  ReconciliationField,
  ReconciliationStatus,
} from "../../../src/domain/reconciliation.js";
import { reconcileOrders } from "../../../src/reconciliation/services/reconciliation-orchestration.service.js";

describe("Reconciliation orchestration integration tests", () => {
  it("should reconcile matching orders and persist the results", async () => {
    const orderIds = ["1", "5", "9", "10"];
    const testStartedAt = new Date();

    const summary = await reconcileOrders(orderIds);

    expect(summary.totalOrders).toBe(4);
    expect(summary.matchedOrders).toBe(4);
    expect(summary.mismatchedOrders).toBe(0);

    expect(summary.results).toHaveLength(4);

    for (const result of summary.results) {
      expect(result.status).toBe(ReconciliationStatus.MATCHED);
      expect(result.differences).toEqual([]);
    }

    const persistedResults = await targetPool.query(
      `
        SELECT
          source_order_id,
          reconciliation_status,
          differences
        FROM reconciliation_results
        WHERE source_order_id = ANY($1::BIGINT[])
          AND checked_at >= $2
        ORDER BY result_id DESC
      `,
      [orderIds, testStartedAt]
    );

    const latestResults = new Map<string, typeof persistedResults.rows[number]>();

    for (const row of persistedResults.rows) {
      if (!latestResults.has(String(row.source_order_id))) {
        latestResults.set(String(row.source_order_id), row);
      }
    }

    expect(latestResults.size).toBe(4);

    for (const orderId of orderIds) {
      const result = latestResults.get(orderId);

      expect(result).toBeDefined();
      expect(result.reconciliation_status).toBe(ReconciliationStatus.MATCHED);
      expect(result.differences).toEqual([]);
    }
  });

  it("should detect and persist a unit price mismatch", async () => {
    const lineResult = await targetPool.query(
        `
        SELECT sl.sales_order_line_id, sl.unit_price
        FROM sales_orders so
        JOIN sales_order_lines sl
            ON sl.sales_order_id = so.sales_order_id
        WHERE so.source_order_id = $1
            AND sl.source_order_item_id = $2
        `,
        ["1", "7"]
    );

    const line = lineResult.rows[0];

    if (!line) {
        throw new Error("Target order line not found for mismatch test");
    }

    const originalUnitPrice = line.unit_price;
    const lineId = line.sales_order_line_id;

    try {
        await targetPool.query(
        `
            UPDATE sales_order_lines
            SET unit_price = unit_price + 1.00
            WHERE sales_order_line_id = $1
        `,
        [lineId]
        );

        const summary = await reconcileOrders(["1"]);

        expect(summary.totalOrders).toBe(1);
        expect(summary.matchedOrders).toBe(0);
        expect(summary.mismatchedOrders).toBe(1);

        const result = summary.results[0];

        expect(result).toBeDefined();

        if (!result) {
          throw new Error("Reconciliation result was not returned");
        }

        expect(result.status).toBe(ReconciliationStatus.MISMATCHED);

        expect(result.differences).toContainEqual(
        expect.objectContaining({
            entity: ReconciliationEntity.ORDER_ITEM,
            field: ReconciliationField.UNIT_PRICE,
        })
        );

        const persistedResult = await targetPool.query(
          `
            SELECT reconciliation_status, differences
            FROM reconciliation_results
            WHERE source_order_id = $1
            ORDER BY result_id DESC
            LIMIT 1
          `,
          ["1"]
        );

        expect(persistedResult.rows).toHaveLength(1);

        expect(persistedResult.rows[0].reconciliation_status).toBe(
          ReconciliationStatus.MISMATCHED
        );

        expect(persistedResult.rows[0].differences).toEqual(
          result.differences
        );

    } finally {
        await targetPool.query(
        `
            UPDATE sales_order_lines
            SET unit_price = $1
            WHERE sales_order_line_id = $2
        `,
        [originalUnitPrice, lineId]
        );
    }
  });

  it("should throw an error when a Source order does not exist", async () => {
    await expect(
      reconcileOrders(["999999999"])
    ).rejects.toThrow(
      "Source orders not found for reconciliation: 999999999"
    );
  });

  it("should reject duplicate order IDs", async () => {
    await expect(
      reconcileOrders(["1", "1"])
    ).rejects.toThrow(
      "Duplicate order IDs provided for reconciliation"
    );
  });

  it("should return an empty summary when no order IDs are provided", async () => {
    const summary = await reconcileOrders([]);

    expect(summary.totalOrders).toBe(0);
    expect(summary.matchedOrders).toBe(0);
    expect(summary.mismatchedOrders).toBe(0);
    expect(summary.results).toEqual([]);
  });

});
