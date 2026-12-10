
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { runEtl } from "../../../src/etl/services/etl-orchestration.service.js";
import { extractSourceData } from "../../../src/etl/services/source-data-extraction.service.js";
import { targetPool } from "../../../src/infrastructure/database/database-connections.js";

const failedOrderId = "1";
const failedOrderItemId = "7";

async function removeTestTrigger(): Promise<void> {
  await targetPool.query(`
    DROP TRIGGER IF EXISTS trg_test_fail_order_line_insert
    ON sales_order_lines;
  `);

  await targetPool.query(`
    DROP FUNCTION IF EXISTS test_fail_order_line_insert();
  `);
}

describe("ETL Orchestration Service", () => {
  beforeAll(async () => {
    await removeTestTrigger();
    // Remove any previous Target data for the order used in this test.
    await targetPool.query(
      `
        DELETE FROM sales_orders
        WHERE source_order_id = $1
      `,
      [failedOrderId]
    );

    // Create a function that fails only for the selected order and line.
    await targetPool.query(`
      CREATE OR REPLACE FUNCTION test_fail_order_line_insert()
      RETURNS TRIGGER AS $$
      BEGIN
          IF NEW.source_order_item_id = ${failedOrderItemId}
             AND EXISTS (
                 SELECT 1
                 FROM sales_orders
                 WHERE sales_order_id = NEW.sales_order_id
                   AND source_order_id = ${failedOrderId}
             )
          THEN
              RAISE EXCEPTION 'Simulated ETL failure for order 1';
          END IF;

          RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await targetPool.query(`
      DROP TRIGGER IF EXISTS trg_test_fail_order_line_insert
      ON sales_order_lines;
    `);

    await targetPool.query(`
      CREATE TRIGGER trg_test_fail_order_line_insert
      BEFORE INSERT ON sales_order_lines
      FOR EACH ROW
      EXECUTE FUNCTION test_fail_order_line_insert();
    `);
  });

  afterAll(async () => {
    // Always remove the temporary database objects.
    await removeTestTrigger();

    // Leave the Target database without the intentionally failed order.
    await targetPool.query(
      `
        DELETE FROM sales_orders
        WHERE source_order_id = $1
      `,
      [failedOrderId]
    );
  });

  it("should isolate failed orders and avoid duplicates on repeated execution", async () => {
    const sourceData = await extractSourceData();

    const customerIds = sourceData.customers.map(
      (customer) => customer.customerId
    );

    const productIds = sourceData.products.map(
      (product) => product.productId
    );

    const orderIds = sourceData.orders.map(
      (order) => order.orderId
    );

    const successfulOrders = sourceData.orders.filter(
      (order) => order.orderId !== failedOrderId
    );

    const expectedOrderLines = successfulOrders.reduce(
      (total, order) => total + order.items.length,
      0
    );

    // First ETL execution.
    const firstResult = await runEtl();

    expect(firstResult.customersProcessed).toBe(customerIds.length);
    expect(firstResult.productsProcessed).toBe(productIds.length);
    expect(firstResult.ordersProcessed).toBe(successfulOrders.length);
    expect(firstResult.ordersFailed).toBe(1);
    expect(firstResult.errors).toHaveLength(1);

    expect(firstResult.errors[0]?.sourceOrderId).toBe(failedOrderId);
    expect(firstResult.errors[0]?.message).toContain(
      "Simulated ETL failure for order 1"
    );

    // Second ETL execution.
    const secondResult = await runEtl();

    expect(secondResult.customersProcessed).toBe(customerIds.length);
    expect(secondResult.productsProcessed).toBe(productIds.length);
    expect(secondResult.ordersProcessed).toBe(successfulOrders.length);
    expect(secondResult.ordersFailed).toBe(1);
    expect(secondResult.errors).toHaveLength(1);

    expect(secondResult.errors[0]?.sourceOrderId).toBe(failedOrderId);
    expect(secondResult.errors[0]?.message).toContain(
      "Simulated ETL failure for order 1"
    );

    // Verify Target database records.
    const targetResult = await targetPool.query(
      `
        SELECT
          (
            SELECT COUNT(*)::INTEGER
            FROM customer_accounts
            WHERE source_customer_id = ANY($1::BIGINT[])
          ) AS customers_count,

          (
            SELECT COUNT(*)::INTEGER
            FROM product_catalog
            WHERE source_product_id = ANY($2::BIGINT[])
          ) AS products_count,

          (
            SELECT COUNT(*)::INTEGER
            FROM sales_orders
            WHERE source_order_id = ANY($3::BIGINT[])
          ) AS orders_count,

          (
            SELECT COUNT(*)::INTEGER
            FROM sales_order_lines sol
            INNER JOIN sales_orders so
              ON so.sales_order_id = sol.sales_order_id
            WHERE so.source_order_id = ANY($3::BIGINT[])
          ) AS order_lines_count,

          (
            SELECT COUNT(*)::INTEGER
            FROM sales_orders
            WHERE source_order_id = $4
          ) AS failed_order_count,

          (
            SELECT COUNT(*)::INTEGER
            FROM sales_order_lines sol
            INNER JOIN sales_orders so
              ON so.sales_order_id = sol.sales_order_id
            WHERE so.source_order_id = $4
          ) AS failed_order_lines_count
      `,
      [customerIds, productIds, orderIds, failedOrderId]
    );

    const targetCounts = targetResult.rows[0];

    expect(targetCounts.customers_count).toBe(customerIds.length);
    expect(targetCounts.products_count).toBe(productIds.length);
    expect(targetCounts.orders_count).toBe(successfulOrders.length);
    expect(targetCounts.order_lines_count).toBe(expectedOrderLines);

    // Failed order header and lines must both be rolled back.
    expect(targetCounts.failed_order_count).toBe(0);
    expect(targetCounts.failed_order_lines_count).toBe(0);
  });
});
