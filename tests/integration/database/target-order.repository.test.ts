
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { OrderWithItems } from "../../../src/domain/order.js";
import { OrderStatus } from "../../../src/domain/order-status.js";
import { transformOrder } from "../../../src/etl/order-transformation.service.js";
import { targetPool } from "../../../src/infrastructure/database/database-connections.js";
import { upsertOrder } from "../../../src/infrastructure/database/repositories/target-order.repository.js";
import { withTransaction } from "../../../src/infrastructure/database/transaction-manager.js";

describe("TargetOrderRepository", () => {
  let sourceCustomerId: string;
  let sourceProductId: string;
  let sourceOrderId: string;
  let sourceOrderItemIds: string[];

  let order: OrderWithItems;

  beforeAll(async () => {
    const timestamp = Date.now().toString();

    sourceCustomerId = `9${timestamp}`;
    sourceProductId = `8${timestamp}`;
    sourceOrderId = `7${timestamp}`;
    sourceOrderItemIds = [`6${timestamp}1`, `6${timestamp}2`];

    const firstOrderItemId = sourceOrderItemIds[0];
    const secondOrderItemId = sourceOrderItemIds[1];

    if (!firstOrderItemId || !secondOrderItemId) {
      throw new Error("Failed to generate test order item IDs");
    }

    await targetPool.query(
      `
        INSERT INTO customer_accounts (
          source_customer_id,
          customer_name,
          contact_email,
          billing_address
        )
        VALUES ($1, $2, $3, $4)
      `,
      [
        sourceCustomerId,
        "Test Customer",
        `target-order-${timestamp}@example.com`,
        "Test Billing Address",
      ]
    );

    await targetPool.query(
      `
        INSERT INTO product_catalog (
          source_product_id,
          product_name,
          description,
          current_price,
          tax_rate,
          currency,
          is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `,
      [
        sourceProductId,
        "Test Order Product",
        "Product for order repository tests",
        "100.00",
        "20.00",
        "EUR",
        true,
      ]
    );

    order = {
      orderId: sourceOrderId,
      customerId: sourceCustomerId,
      orderDate: new Date(),
      status: OrderStatus.NEW,
      discountPercent: "10.00",
      currencyCode: "EUR",
      shippingAddress: "Test Shipping Address",
      items: [
        {
          orderItemId: firstOrderItemId,
          orderId: sourceOrderId,
          productId: sourceProductId,
          quantity: 2,
          unitPrice: "100.00",
          taxRate: "20.00",
          currencyCode: "EUR",
        },
        {
          orderItemId: secondOrderItemId,
          orderId: sourceOrderId,
          productId: sourceProductId,
          quantity: 1,
          unitPrice: "50.00",
          taxRate: "20.00",
          currencyCode: "EUR",
        },
      ],
    };
  });

  afterAll(async () => {
    await withTransaction(targetPool, async (client) => {
      await client.query(
        "DELETE FROM sales_orders WHERE source_order_id = $1",
        [sourceOrderId]
      );

      await client.query(
        "DELETE FROM customer_accounts WHERE source_customer_id = $1",
        [sourceCustomerId]
      );

      await client.query(
        "DELETE FROM product_catalog WHERE source_product_id = $1",
        [sourceProductId]
      );
    });
  });

  it("should insert a new order with its lines", async () => {
    await withTransaction(targetPool, async (client) => {
      await upsertOrder(client, transformOrder(order));

      const orderResult = await client.query(
        `
          SELECT sales_order_id, source_order_id, account_id,
                 order_status, discount_percent, currency,
                 gross_amount, discount_amount, taxable_amount,
                 tax_amount, total_amount, shipping_address,
                 processed_at
          FROM sales_orders
          WHERE source_order_id = $1
        `,
        [sourceOrderId]
      );

      expect(orderResult.rows).toHaveLength(1);

      const insertedOrder = orderResult.rows[0];

      expect(insertedOrder.source_order_id).toBe(sourceOrderId);
      expect(insertedOrder.order_status).toBe("PENDING");
      expect(insertedOrder.discount_percent).toBe("10.00");
      expect(insertedOrder.currency).toBe("EUR");
      expect(insertedOrder.gross_amount).toBe("250.00");
      expect(insertedOrder.discount_amount).toBe("25.00");
      expect(insertedOrder.taxable_amount).toBe("225.00");
      expect(insertedOrder.tax_amount).toBe("45.00");
      expect(insertedOrder.total_amount).toBe("270.00");
      expect(insertedOrder.shipping_address).toBe("Test Shipping Address");
      expect(insertedOrder.processed_at).toBeInstanceOf(Date);
      expect(insertedOrder.sales_order_id).toBeDefined();

      const linesResult = await client.query(
        `
          SELECT source_order_item_id, sales_order_id,
                 source_product_id, product_id, quantity,
                 unit_price, tax_rate, gross_amount,
                 discount_amount, taxable_amount,
                 tax_amount, total_amount, currency
          FROM sales_order_lines
          WHERE sales_order_id = $1
          ORDER BY source_order_item_id
        `,
        [insertedOrder.sales_order_id]
      );

      expect(linesResult.rows).toHaveLength(2);

      expect(linesResult.rows[0].source_order_item_id).toBe(
        sourceOrderItemIds[0]
      );

      expect(linesResult.rows[1].source_order_item_id).toBe(
        sourceOrderItemIds[1]
      );

      expect(linesResult.rows[0].currency).toBe("EUR");
      expect(linesResult.rows[1].currency).toBe("EUR");
    });
  });

  it("should not create duplicate records when the order is upserted again", async () => {
    await withTransaction(targetPool, async (client) => {
      await upsertOrder(client, transformOrder(order));

      const orderResult = await client.query(
        `
          SELECT COUNT(*)::INTEGER AS count
          FROM sales_orders
          WHERE source_order_id = $1
        `,
        [sourceOrderId]
      );

      const linesResult = await client.query(
        `
          SELECT COUNT(*)::INTEGER AS count
          FROM sales_order_lines
          WHERE source_order_item_id = ANY($1::BIGINT[])
        `,
        [sourceOrderItemIds]
      );

      expect(orderResult.rows[0].count).toBe(1);
      expect(linesResult.rows[0].count).toBe(2);
    });
  });

  it("should update an existing order without changing target IDs", async () => {
    await withTransaction(targetPool, async (client) => {
      const originalOrderResult = await client.query(
        `
          SELECT sales_order_id
          FROM sales_orders
          WHERE source_order_id = $1
        `,
        [sourceOrderId]
      );

      const originalOrder = originalOrderResult.rows[0];

      if (!originalOrder) {
        throw new Error("Test order not found");
      }

      const originalLinesResult = await client.query(
        `
          SELECT source_order_item_id, sales_order_line_id
          FROM sales_order_lines
          WHERE sales_order_id = $1
        `,
        [originalOrder.sales_order_id]
      );

      const updatedOrder: OrderWithItems = {
        ...order,
        status: OrderStatus.PROCESSING,
        discountPercent: "5.00",
        items: order.items.map((item) => ({
          ...item,
          quantity: item.quantity + 1,
        })),
      };

      await upsertOrder(client, transformOrder(updatedOrder));

      const updatedOrderResult = await client.query(
        `
          SELECT sales_order_id, order_status, discount_percent,
                 gross_amount, discount_amount, taxable_amount,
                 tax_amount, total_amount
          FROM sales_orders
          WHERE source_order_id = $1
        `,
        [sourceOrderId]
      );

      const updatedRow = updatedOrderResult.rows[0];

      expect(updatedRow.sales_order_id).toBe(originalOrder.sales_order_id);
      expect(updatedRow.order_status).toBe("IN_PROGRESS");
      expect(updatedRow.discount_percent).toBe("5.00");
      expect(updatedRow.gross_amount).toBe("400.00");
      expect(updatedRow.discount_amount).toBe("20.00");
      expect(updatedRow.taxable_amount).toBe("380.00");
      expect(updatedRow.tax_amount).toBe("76.00");
      expect(updatedRow.total_amount).toBe("456.00");

      const updatedLinesResult = await client.query(
        `
        SELECT
          source_order_item_id,
          sales_order_line_id,
          quantity,
          gross_amount,
          discount_amount,
          taxable_amount,
          tax_amount,
          total_amount
        FROM sales_order_lines
        WHERE sales_order_id = $1
        ORDER BY source_order_item_id
        `,
        [originalOrder.sales_order_id]
      );

      expect(updatedLinesResult.rows).toHaveLength(2);

      for (const originalLine of originalLinesResult.rows) {
        const updatedLine = updatedLinesResult.rows.find(
          (line) =>
            line.source_order_item_id === originalLine.source_order_item_id
        );

        expect(updatedLine).toBeDefined();
        expect(updatedLine.sales_order_line_id).toBe(
          originalLine.sales_order_line_id
        );
      }

      expect(updatedLinesResult.rows[0].quantity).toBe(3);
      expect(updatedLinesResult.rows[1].quantity).toBe(2);
      // First line: quantity 3, unit price 100, 5% discount, 20% tax.
      expect(updatedLinesResult.rows[0].gross_amount).toBe("300.00");
      expect(updatedLinesResult.rows[0].discount_amount).toBe("15.00");
      expect(updatedLinesResult.rows[0].taxable_amount).toBe("285.00");
      expect(updatedLinesResult.rows[0].tax_amount).toBe("57.00");
      expect(updatedLinesResult.rows[0].total_amount).toBe("342.00");

      // Second line: quantity 2, unit price 50, 5% discount, 20% tax.
      expect(updatedLinesResult.rows[1].gross_amount).toBe("100.00");
      expect(updatedLinesResult.rows[1].discount_amount).toBe("5.00");
      expect(updatedLinesResult.rows[1].taxable_amount).toBe("95.00");
      expect(updatedLinesResult.rows[1].tax_amount).toBe("19.00");
      expect(updatedLinesResult.rows[1].total_amount).toBe("114.00");
    });
  });

  it("should remove target lines that no longer exist in the source order", async () => {
    await withTransaction(targetPool, async (client) => {
      const firstOrderItem = order.items[0];

      if (!firstOrderItem) {
        throw new Error("Test order has no items");
      }

      const updatedOrder: OrderWithItems = {
        ...order,
        status: OrderStatus.PROCESSING,
        discountPercent: "5.00",
        items: [firstOrderItem],
      };

      await upsertOrder(client, transformOrder(updatedOrder));

      const orderResult = await client.query(
        `
          SELECT sales_order_id
          FROM sales_orders
          WHERE source_order_id = $1
        `,
        [sourceOrderId]
      );

      const targetOrder = orderResult.rows[0];

      if (!targetOrder) {
        throw new Error("Test order not found");
      }

      const linesResult = await client.query(
        `
          SELECT source_order_item_id
          FROM sales_order_lines
          WHERE sales_order_id = $1
        `,
        [targetOrder.sales_order_id]
      );

      expect(linesResult.rows).toHaveLength(1);
      expect(linesResult.rows[0].source_order_item_id).toBe(
        sourceOrderItemIds[0]
      );
    });
  });
});
