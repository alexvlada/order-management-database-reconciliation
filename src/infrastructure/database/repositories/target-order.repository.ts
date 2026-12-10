
import type { PoolClient } from "pg";

import type { TargetOrderDto } from "../../../etl/dto/target-order.dto.js";

export async function upsertOrder(
  client: PoolClient,
  order: TargetOrderDto
): Promise<void> {
  const customerResult = await client.query<{
    account_id: string;
  }>(
    `
      SELECT account_id
      FROM customer_accounts
      WHERE source_customer_id = $1
    `,
    [order.sourceCustomerId]
  );

  const customer = customerResult.rows[0];

  if (!customer) {
    throw new Error(
      `Target customer not found for source customer ${order.sourceCustomerId}`
    );
  }

  const orderResult = await client.query<{
    sales_order_id: string;
  }>(
    `
      INSERT INTO sales_orders (
        source_order_id,
        account_id,
        order_timestamp,
        order_status,
        discount_percent,
        currency,
        gross_amount,
        discount_amount,
        taxable_amount,
        tax_amount,
        total_amount,
        shipping_address
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (source_order_id)
      DO UPDATE SET
        account_id = EXCLUDED.account_id,
        order_timestamp = EXCLUDED.order_timestamp,
        order_status = EXCLUDED.order_status,
        discount_percent = EXCLUDED.discount_percent,
        currency = EXCLUDED.currency,
        gross_amount = EXCLUDED.gross_amount,
        discount_amount = EXCLUDED.discount_amount,
        taxable_amount = EXCLUDED.taxable_amount,
        tax_amount = EXCLUDED.tax_amount,
        total_amount = EXCLUDED.total_amount,
        shipping_address = EXCLUDED.shipping_address,
        processed_at = CURRENT_TIMESTAMP
      RETURNING sales_order_id
    `,
    [
      order.sourceOrderId,
      customer.account_id,
      order.orderTimestamp,
      order.orderStatus,
      order.discountPercent,
      order.currency,
      order.grossAmount,
      order.discountAmount,
      order.taxableAmount,
      order.taxAmount,
      order.totalAmount,
      order.shippingAddress,
    ]
  );

  const insertedOrder = orderResult.rows[0];

  if (!insertedOrder) {
    throw new Error(
      `Failed to insert or update target order ${order.sourceOrderId}`
    );
  }

  const salesOrderId = insertedOrder.sales_order_id;

  for (const line of order.lines) {
    const productResult = await client.query<{
      product_id: string;
      currency: string;
    }>(
      `
        SELECT product_id, currency
        FROM product_catalog
        WHERE source_product_id = $1
      `,
      [line.sourceProductId]
    );

    const product = productResult.rows[0];

    if (!product) {
      throw new Error(
        `Target product not found for source product ${line.sourceProductId}`
      );
    }

    if (product.currency !== line.currency) {
      throw new Error(
        `Target product currency mismatch for source product ${line.sourceProductId}`
      );
    }

    await client.query(
      `
        INSERT INTO sales_order_lines (
          source_order_item_id,
          sales_order_id,
          source_product_id,
          product_id,
          quantity,
          unit_price,
          tax_rate,
          gross_amount,
          discount_amount,
          taxable_amount,
          tax_amount,
          total_amount,
          currency
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        ON CONFLICT (source_order_item_id)
        DO UPDATE SET
          sales_order_id = EXCLUDED.sales_order_id,
          source_product_id = EXCLUDED.source_product_id,
          product_id = EXCLUDED.product_id,
          quantity = EXCLUDED.quantity,
          unit_price = EXCLUDED.unit_price,
          tax_rate = EXCLUDED.tax_rate,
          gross_amount = EXCLUDED.gross_amount,
          discount_amount = EXCLUDED.discount_amount,
          taxable_amount = EXCLUDED.taxable_amount,
          tax_amount = EXCLUDED.tax_amount,
          total_amount = EXCLUDED.total_amount,
          currency = EXCLUDED.currency
      `,
      [
        line.sourceOrderItemId,
        salesOrderId,
        line.sourceProductId,
        product.product_id,
        line.quantity,
        line.unitPrice,
        line.taxRate,
        line.grossAmount,
        line.discountAmount,
        line.taxableAmount,
        line.taxAmount,
        line.totalAmount,
        line.currency,
      ]
    );
  }

  await client.query(
    `
      DELETE FROM sales_order_lines
      WHERE sales_order_id = $1
        AND NOT (source_order_item_id = ANY($2::BIGINT[]))
    `,
    [
      salesOrderId,
      order.lines.map((line) => line.sourceOrderItemId),
    ]
  );
}
