
import { sourcePool, targetPool } from "../../infrastructure/database/database-connections.js";
import { withTransaction } from "../../infrastructure/database/transaction-manager.js";

import {
  ReconciliationStatus,
  type OrderReconciliationResult,
  type ReconciliationSummary,
} from "../../domain/reconciliation.js";

import { findSourceOrdersForReconciliation } from "../repositories/source-reconciliation.repository.js";
import { findTargetOrdersForReconciliation } from "../repositories/target-reconciliation.repository.js";
import { saveReconciliationResults } from "../repositories/target-reconciliation-results.repository.js";

import {
  compareOrderHeader,
  compareOrderLines,
} from "./reconciliation.service.js";

export async function reconcileOrders(
  orderIds: string[]
): Promise<ReconciliationSummary> {
  const startedAt = new Date();

  // Reject duplicate IDs to prevent duplicate reconciliation results.
  const uniqueOrderIds = [...new Set(orderIds)];

  if (uniqueOrderIds.length !== orderIds.length) {
    throw new Error("Duplicate order IDs provided for reconciliation");
  }

  // No database access is needed when there are no orders to reconcile.
  if (uniqueOrderIds.length === 0) {
    const finishedAt = new Date();

    return {
      totalOrders: 0,
      matchedOrders: 0,
      mismatchedOrders: 0,
      startedAt,
      finishedAt,
      results: [],
    };
  }

  // Read Source data from a consistent database snapshot.
  const sourceOrders = await withTransaction(
    sourcePool,
    (client) =>
      findSourceOrdersForReconciliation(client, uniqueOrderIds),
    {
      isolationLevel: "REPEATABLE READ",
      readOnly: true,
    }
  );

  // Verify that every requested Source order was found.
  const foundSourceOrderIds = new Set(
    sourceOrders.map((order) => order.orderId)
  );

  const missingSourceOrderIds = uniqueOrderIds.filter(
    (orderId) => !foundSourceOrderIds.has(orderId)
  );

  if (missingSourceOrderIds.length > 0) {
    throw new Error(
      `Source orders not found for reconciliation: ${missingSourceOrderIds.join(", ")}`
    );
  }

  // Read Target data, compare orders and persist results
  // within a single Target transaction.
  const results = await withTransaction(
    targetPool,
    async (client) => {
      const targetOrders = await findTargetOrdersForReconciliation(
        client,
        uniqueOrderIds
      );

      // Verify that every requested Target order was found.
      const foundTargetOrderIds = new Set(
        targetOrders.map((order) => order.sourceOrderId)
      );

      const missingTargetOrderIds = uniqueOrderIds.filter(
        (orderId) => !foundTargetOrderIds.has(orderId)
      );

      if (missingTargetOrderIds.length > 0) {
        throw new Error(
          `Target orders not found for reconciliation: ${missingTargetOrderIds.join(", ")}`
        );
      }

      const sourceOrdersById = new Map(
        sourceOrders.map((order) => [order.orderId, order])
      );

      const targetOrdersById = new Map(
        targetOrders.map((order) => [order.sourceOrderId, order])
      );

      const reconciliationResults: OrderReconciliationResult[] = [];

      for (const orderId of uniqueOrderIds) {
        const sourceOrder = sourceOrdersById.get(orderId);
        const targetOrder = targetOrdersById.get(orderId);

        if (!sourceOrder || !targetOrder) {
          throw new Error(
            `Unable to retrieve reconciliation data for order ${orderId}`
          );
        }

        const differences = [
          ...compareOrderHeader(sourceOrder, targetOrder),
          ...compareOrderLines(sourceOrder, targetOrder),
        ];

        reconciliationResults.push({
          orderId,
          status:
            differences.length === 0
              ? ReconciliationStatus.MATCHED
              : ReconciliationStatus.MISMATCHED,
          differences,
          checkedAt: new Date(),
        });
      }

      await saveReconciliationResults(
        client,
        reconciliationResults
      );

      return reconciliationResults;
    },
    {
      isolationLevel: "REPEATABLE READ",
      readOnly: false,
    }
  );

  // Build the final reconciliation summary.
  const finishedAt = new Date();

  return {
    totalOrders: results.length,
    matchedOrders: results.filter(
      (result) => result.status === ReconciliationStatus.MATCHED
    ).length,
    mismatchedOrders: results.filter(
      (result) => result.status === ReconciliationStatus.MISMATCHED
    ).length,
    startedAt,
    finishedAt,
    results,
  };
}
