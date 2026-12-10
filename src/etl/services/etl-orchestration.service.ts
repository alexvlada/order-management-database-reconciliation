
import type { OrderWithItems } from "../../domain/order.js";

import { targetPool } from "../../infrastructure/database/database-connections.js";
import { withTransaction } from "../../infrastructure/database/transaction-manager.js";

import { upsertCustomer } from "../../infrastructure/database/repositories/target-customer.repository.js";
import { upsertProduct } from "../../infrastructure/database/repositories/target-product.repository.js";
import { upsertOrder } from "../../infrastructure/database/repositories/target-order.repository.js";

import {
  createEtlBatch,
  completeEtlBatch,
} from "../../infrastructure/database/repositories/target-etl-batch.repository.js";

import {
  createEtlError,
  type EtlErrorType as LoggedEtlErrorType,
} from "../../infrastructure/database/repositories/target-etl-error.repository.js";

import { extractSourceData } from "./source-data-extraction.service.js";

import { transformCustomer } from "../customer-transformation.service.js";
import { transformProduct } from "../product-transformation.service.js";
import { transformOrder } from "../order-transformation.service.js";

export interface EtlOrderError {
  sourceOrderId: string;
  message: string;
}

export interface EtlResult {
  customersProcessed: number;
  productsProcessed: number;
  ordersProcessed: number;
  ordersFailed: number;
  successfulOrderIds: string[];
  errors: EtlOrderError[];
}

interface EtlFailureContext {
  errorType: LoggedEtlErrorType;
  entityName: string;
  phase: string;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function persistEtlError(
  batchId: string,
  errorType: LoggedEtlErrorType,
  severity: "WARNING" | "ERROR" | "CRITICAL",
  entityName: string,
  message: string,
  sourceRecordId?: string,
  details?: Record<string, unknown>
): Promise<void> {
  await withTransaction(targetPool, async (client) => {
    await createEtlError(client, {
      batchId,
      errorType,
      severity,
      entityName,
      message,
      ...(sourceRecordId !== undefined ? { sourceRecordId } : {}),
      ...(details !== undefined ? { details } : {}),
    });
  });
}

export async function runEtl(): Promise<EtlResult> {
  // Create the batch before starting source extraction.
  const batchId = await withTransaction(targetPool, async (client) =>
    createEtlBatch(client, { mode: "FULL" })
  );

  let totalRecords = 0;
  let successfulRecords = 0;
  let failedRecords = 0;

  let failureContext: EtlFailureContext = {
    errorType: "DATABASE",
    entityName: "SOURCE_DATA",
    phase: "source_extraction",
  };

  const result: EtlResult = {
    customersProcessed: 0,
    productsProcessed: 0,
    ordersProcessed: 0,
    ordersFailed: 0,
    successfulOrderIds: [],
    errors: [],
  };

  try {
    // Extract source data.
    const sourceData = await extractSourceData();

    totalRecords =
      sourceData.customers.length +
      sourceData.products.length +
      sourceData.orders.length;

    // Transform customers.
    failureContext = {
      errorType: "TRANSFORMATION",
      entityName: "CUSTOMERS",
      phase: "customer_transformation",
    };

    let customers;

    try {
      customers = sourceData.customers.map(transformCustomer);
    } catch (error) {
    failedRecords += sourceData.customers.length;
    throw error;
    }

    // Load customers in one transaction.
    failureContext = {
      errorType: "DATABASE",
      entityName: "CUSTOMERS",
      phase: "customer_load",
    };

    try {
      await withTransaction(targetPool, async (client) => {
        for (const customer of customers) {
          await upsertCustomer(client, customer);
        }
      });
    } catch (error) {
      failedRecords += customers.length;
      throw error;
    }

    result.customersProcessed = customers.length;
    successfulRecords += customers.length;

    // Transform products.
    failureContext = {
      errorType: "TRANSFORMATION",
      entityName: "PRODUCTS",
      phase: "product_transformation",
    };

    let products;

    try {
      products = sourceData.products.map(transformProduct);
    } catch (error) {
      failedRecords += sourceData.products.length;
      throw error;
    }

    // Load products in one transaction.
    failureContext = {
      errorType: "DATABASE",
      entityName: "PRODUCTS",
      phase: "product_load",
    };

    try {
      await withTransaction(targetPool, async (client) => {
        for (const product of products) {
          await upsertProduct(client, product);
        }
      });
    } catch (error) {
      failedRecords += products.length;
      throw error;
    }

    result.productsProcessed = products.length;
    successfulRecords += products.length;

    // Process each order in its own transaction.
    for (const sourceOrder of sourceData.orders) {
      let order;

      // Transform order.
      try {
        order = transformOrder(sourceOrder);
      } catch (error) {
        const message = getErrorMessage(error);

        result.ordersFailed++;
        failedRecords++;

        result.errors.push({
          sourceOrderId: sourceOrder.orderId,
          message,
        });

        await persistEtlError(
          batchId,
          "TRANSFORMATION",
          "ERROR",
          "ORDER",
          message,
          sourceOrder.orderId,
          { phase: "order_transformation" }
        );

        continue;
      }

      // Load order in its own transaction.
      try {
        await withTransaction(targetPool, async (client) => {
          await upsertOrder(client, order);
        });

        result.ordersProcessed++;
        result.successfulOrderIds.push(sourceOrder.orderId);
        successfulRecords++;
      } catch (error) {
        const message = getErrorMessage(error);

        result.ordersFailed++;
        failedRecords++;

        result.errors.push({
          sourceOrderId: sourceOrder.orderId,
          message,
        });

        await persistEtlError(
          batchId,
          "DATABASE",
          "ERROR",
          "ORDER",
          message,
          sourceOrder.orderId,
          { phase: "order_load" }
        );
      }
    }

    // Finalize the batch.
    await withTransaction(targetPool, async (client) => {
      await completeEtlBatch(client, {
        batchId,
        status:
          failedRecords > 0
            ? "COMPLETED_WITH_ERRORS"
            : "COMPLETED",
        totalRecords,
        successfulRecords,
        failedRecords,
      });
    });

    return result;
  } catch (error) {
    const message = getErrorMessage(error);
    let batchErrorMessage = message;

    // Persist critical batch-level error separately.
    try {
      await persistEtlError(
        batchId,
        failureContext.errorType,
        "CRITICAL",
        failureContext.entityName,
        message,
        undefined,
        { phase: failureContext.phase }
      );
    } catch (loggingError) {
      batchErrorMessage +=
        ` | Failed to persist error log: ${getErrorMessage(loggingError)}`;
    }

    // Mark the batch as FAILED.
    try {
      await withTransaction(targetPool, async (client) => {
        await completeEtlBatch(client, {
          batchId,
          status: "FAILED",
          totalRecords,
          successfulRecords,
          failedRecords,
          errorMessage: batchErrorMessage,
        });
      });
    } catch (finalizationError) {
      throw new Error(
        `ETL failed: ${message}. Batch finalization also failed: ${getErrorMessage(finalizationError)}`
      );
    }

    throw error;
  }
}
