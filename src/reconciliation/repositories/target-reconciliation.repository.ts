import type { PoolClient, QueryResultRow } from "pg";

export interface TargetOrderLine {
  sourceOrderItemId: string;
  sourceProductId: string;
  quantity: number;
  unitPrice: string;
  taxRate: string;
  grossAmount: string;
  discountAmount: string;
  taxableAmount: string;
  taxAmount: string;
  totalAmount: string;
  currency: string;
}

export interface TargetOrderWithLines {
  sourceOrderId: string;
  orderTimestamp: Date;
  orderStatus: string;
  discountPercent: string;
  currency: string;
  grossAmount: string;
  discountAmount: string;
  taxableAmount: string;
  taxAmount: string;
  totalAmount: string;
  shippingAddress: string;
  lines: TargetOrderLine[];
}

interface TargetOrderWithLineRow extends QueryResultRow {
  source_order_id: string;
  order_timestamp: Date;
  order_status: string;
  discount_percent: string;
  currency: string;
  gross_amount: string;
  discount_amount: string;
  taxable_amount: string;
  tax_amount: string;
  total_amount: string;
  shipping_address: string;

  source_order_item_id: string | null;
  source_product_id: string | null;
  quantity: number | null;
  unit_price: string | null;
  tax_rate: string | null;
  line_gross_amount: string | null;
  line_discount_amount: string | null;
  line_taxable_amount: string | null;
  line_tax_amount: string | null;
  line_total_amount: string | null;
  line_currency: string | null;
}

export async function findTargetOrdersForReconciliation(
  client: PoolClient,
  orderIds: string[]
): Promise<TargetOrderWithLines[]> {
  if (orderIds.length === 0) {
    return [];
  }

  const result = await client.query<TargetOrderWithLineRow>(
    `
      SELECT
        so.source_order_id,
        so.order_timestamp,
        so.order_status,
        so.discount_percent,
        so.currency,
        so.gross_amount,
        so.discount_amount,
        so.taxable_amount,
        so.tax_amount,
        so.total_amount,
        so.shipping_address,

        sol.source_order_item_id,
        sol.source_product_id,
        sol.quantity,
        sol.unit_price,
        sol.tax_rate,
        sol.gross_amount AS line_gross_amount,
        sol.discount_amount AS line_discount_amount,
        sol.taxable_amount AS line_taxable_amount,
        sol.tax_amount AS line_tax_amount,
        sol.total_amount AS line_total_amount,
        sol.currency AS line_currency

      FROM sales_orders so
      LEFT JOIN sales_order_lines sol
        ON sol.sales_order_id = so.sales_order_id

      WHERE so.source_order_id = ANY($1::BIGINT[])

      ORDER BY
        so.source_order_id,
        sol.source_order_item_id
    `,
    [orderIds]
  );

  const orders = new Map<string, TargetOrderWithLines>();

  for (const row of result.rows) {
    let order = orders.get(row.source_order_id);

    if (!order) {
      order = {
        sourceOrderId: row.source_order_id,
        orderTimestamp: row.order_timestamp,
        orderStatus: row.order_status,
        discountPercent: row.discount_percent,
        currency: row.currency,
        grossAmount: row.gross_amount,
        discountAmount: row.discount_amount,
        taxableAmount: row.taxable_amount,
        taxAmount: row.tax_amount,
        totalAmount: row.total_amount,
        shippingAddress: row.shipping_address,
        lines: [],
      };

      orders.set(row.source_order_id, order);
    }

    if (row.source_order_item_id !== null) {
      if (
        row.source_product_id === null ||
        row.quantity === null ||
        row.unit_price === null ||
        row.tax_rate === null ||
        row.line_gross_amount === null ||
        row.line_discount_amount === null ||
        row.line_taxable_amount === null ||
        row.line_tax_amount === null ||
        row.line_total_amount === null ||
        row.line_currency === null
      ) {
        throw new Error(
          `Incomplete target order line data for order ${row.source_order_id}`
        );
      }

      order.lines.push({
        sourceOrderItemId: row.source_order_item_id,
        sourceProductId: row.source_product_id,
        quantity: row.quantity,
        unitPrice: row.unit_price,
        taxRate: row.tax_rate,
        grossAmount: row.line_gross_amount,
        discountAmount: row.line_discount_amount,
        taxableAmount: row.line_taxable_amount,
        taxAmount: row.line_tax_amount,
        totalAmount: row.line_total_amount,
        currency: row.line_currency,
      });
    }
  }

  return [...orders.values()];
}