
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  extractSourceData: vi.fn(),
  transformCustomer: vi.fn(),
  transformProduct: vi.fn(),
}));

vi.mock("../../../src/etl/services/source-data-extraction.service.js", () => ({
  extractSourceData: mocks.extractSourceData,
}));

vi.mock("../../../src/etl/customer-transformation.service.js", () => ({
  transformCustomer: mocks.transformCustomer,
}));

vi.mock("../../../src/etl/product-transformation.service.js", () => ({
  transformProduct: mocks.transformProduct,
}));

import { runEtl } from "../../../src/etl/services/etl-orchestration.service.js";
import { targetPool } from "../../../src/infrastructure/database/database-connections.js";

async function getLatestBatch(previousBatchId: string) {
  const result = await targetPool.query(
    `
      SELECT *
      FROM etl_batch_log
      WHERE batch_id > $1
      ORDER BY batch_id DESC
      LIMIT 1
    `,
    [previousBatchId]
  );

  expect(result.rows).toHaveLength(1);

  return result.rows[0];
}

async function getPreviousBatchId(): Promise<string> {
  const result = await targetPool.query(
    `
      SELECT COALESCE(MAX(batch_id), 0)::TEXT AS last_batch_id
      FROM etl_batch_log
    `
  );

  return result.rows[0].last_batch_id;
}

describe("ETL Transformation Failure Handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should count all customers as failed when customer transformation fails", async () => {
    const customerCount = 3;
    const previousBatchId = await getPreviousBatchId();

    mocks.extractSourceData.mockResolvedValue({
      customers: Array.from({ length: customerCount }, (_, index) => ({
        customerId: String(index + 1),
      })),
      products: [],
      orders: [],
    });

    mocks.transformCustomer.mockImplementation(() => {
      throw new Error("Simulated customer transformation failure");
    });

    await expect(runEtl()).rejects.toThrow(
      "Simulated customer transformation failure"
    );

    const batch = await getLatestBatch(previousBatchId);

    expect(batch.batch_status).toBe("FAILED");
    expect(batch.total_records).toBe(customerCount);
    expect(batch.processed_records).toBe(customerCount);
    expect(batch.successful_records).toBe(0);
    expect(batch.failed_records).toBe(customerCount);

    const errorResult = await targetPool.query(
      `
        SELECT *
        FROM etl_error_log
        WHERE batch_id = $1
      `,
      [batch.batch_id]
    );

    expect(errorResult.rows).toHaveLength(1);
    expect(errorResult.rows[0].error_type).toBe("TRANSFORMATION");
    expect(errorResult.rows[0].severity).toBe("CRITICAL");
    expect(errorResult.rows[0].entity_name).toBe("CUSTOMERS");
    expect(errorResult.rows[0].message).toContain("Simulated customer transformation failure");
  });

  it("should count all products as failed when product transformation fails", async () => {
    const productCount = 4;
    const previousBatchId = await getPreviousBatchId();

    mocks.extractSourceData.mockResolvedValue({
      customers: [],
      products: Array.from({ length: productCount }, (_, index) => ({
        productId: String(index + 1),
      })),
      orders: [],
    });

    mocks.transformProduct.mockImplementation(() => {
      throw new Error("Simulated product transformation failure");
    });

    await expect(runEtl()).rejects.toThrow(
      "Simulated product transformation failure"
    );

    const batch = await getLatestBatch(previousBatchId);

    expect(batch.batch_status).toBe("FAILED");
    expect(batch.total_records).toBe(productCount);
    expect(batch.processed_records).toBe(productCount);
    expect(batch.successful_records).toBe(0);
    expect(batch.failed_records).toBe(productCount);

    const errorResult = await targetPool.query(
      `
        SELECT *
        FROM etl_error_log
        WHERE batch_id = $1
      `,
      [batch.batch_id]
    );

    expect(errorResult.rows).toHaveLength(1);
    expect(errorResult.rows[0].error_type).toBe("TRANSFORMATION");
    expect(errorResult.rows[0].severity).toBe("CRITICAL");
    expect(errorResult.rows[0].entity_name).toBe("PRODUCTS");
    expect(errorResult.rows[0].message).toContain("Simulated product transformation failure");
  });
});
