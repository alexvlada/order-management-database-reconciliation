
import type { PoolClient, QueryResultRow } from "pg";

import type {
  Order,
  OrderItem,
  OrderWithItems,
} from "../../../domain/order.js";

import { OrderStatus } from "../../../domain/order-status.js";

interface OrderRow extends QueryResultRow {
  order_id: string;
  customer_id: string;
  order_date: Date;
  status: string;
  discount_percent: string;
  currency_code: string;
  shipping_address: string;
}

interface OrderItemRow extends QueryResultRow {
  order_item_id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  unit_price: string;
  tax_rate: string;
  currency_code: string;
}

interface ActiveOrderWithItemRow extends OrderRow {
  order_item_id: string | null;
  product_id: string | null;
  quantity: number | null;
  unit_price: string | null;
  tax_rate: string | null;
  item_currency_code: string | null;
}

interface ArchivedOrderRow extends OrderRow {
  items_snapshot: OrderItem[];
}

function mapOrder(row: OrderRow): Order {
  return {
    orderId: row.order_id,
    customerId: row.customer_id,
    orderDate: row.order_date,
    status: row.status as OrderStatus,
    discountPercent: row.discount_percent,
    currencyCode: row.currency_code,
    shippingAddress: row.shipping_address,
  };
}

function mapOrderItem(row: OrderItemRow): OrderItem {
  return {
    orderItemId: row.order_item_id,
    orderId: row.order_id,
    productId: row.product_id,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    taxRate: row.tax_rate,
    currencyCode: row.currency_code,
  };
}

export async function findOrderWithItems(
  client: PoolClient,
  orderId: string
): Promise<OrderWithItems | null> {
  const orderResult = await client.query<OrderRow>(
    `
      SELECT
        order_id,
        customer_id,
        order_date,
        status,
        discount_percent,
        currency_code,
        shipping_address
      FROM orders
      WHERE order_id = $1
    `,
    [orderId]
  );

  const orderRow = orderResult.rows[0];

  if (!orderRow) {
    return null;
  }

  const itemResult = await client.query<OrderItemRow>(
    `
      SELECT
        order_item_id,
        order_id,
        product_id,
        quantity,
        unit_price,
        tax_rate,
        currency_code
      FROM order_items
      WHERE order_id = $1
      ORDER BY order_item_id
    `,
    [orderId]
  );

  return {
    ...mapOrder(orderRow),
    items: itemResult.rows.map(mapOrderItem),
  };
}

export async function findArchivedOrderWithItems(
  client: PoolClient,
  orderId: string
): Promise<OrderWithItems | null> {
  const result = await client.query<ArchivedOrderRow>(
    `
      SELECT
        order_id,
        customer_id,
        order_date,
        status,
        discount_percent,
        currency_code,
        shipping_address,
        items_snapshot
      FROM orders_archive
      WHERE order_id = $1
    `,
    [orderId]
  );

  const archivedOrder = result.rows[0];

  if (!archivedOrder) {
    return null;
  }

  return {
    ...mapOrder(archivedOrder),
    items: archivedOrder.items_snapshot,
  };
}

export async function findAllOrdersWithItems(
  client: PoolClient
): Promise<OrderWithItems[]> {
  const activeOrdersResult = await client.query<ActiveOrderWithItemRow>(
    `
      SELECT
        o.order_id,
        o.customer_id,
        o.order_date,
        o.status,
        o.discount_percent,
        o.currency_code,
        o.shipping_address,
        oi.order_item_id,
        oi.product_id,
        oi.quantity,
        oi.unit_price,
        oi.tax_rate,
        oi.currency_code AS item_currency_code
      FROM orders o
      LEFT JOIN order_items oi
        ON oi.order_id = o.order_id
      ORDER BY o.order_id, oi.order_item_id
    `
  );

  const activeOrders = new Map<string, OrderWithItems>();

  for (const row of activeOrdersResult.rows) {
    let order = activeOrders.get(row.order_id);

    if (!order) {
      order = {
        ...mapOrder(row),
        items: [],
      };

      activeOrders.set(row.order_id, order);
    }

    if (row.order_item_id !== null) {
      if (
        row.product_id === null ||
        row.quantity === null ||
        row.unit_price === null ||
        row.tax_rate === null ||
        row.item_currency_code === null
      ) {
        throw new Error(
          `Incomplete order item data for order ${row.order_id}`
        );
      }

      order.items.push({
        orderItemId: row.order_item_id,
        orderId: row.order_id,
        productId: row.product_id,
        quantity: row.quantity,
        unitPrice: row.unit_price,
        taxRate: row.tax_rate,
        currencyCode: row.item_currency_code,
      });
    }
  }

  const archivedOrdersResult = await client.query<ArchivedOrderRow>(
    `
      SELECT
        order_id,
        customer_id,
        order_date,
        status,
        discount_percent,
        currency_code,
        shipping_address,
        items_snapshot
      FROM orders_archive
      ORDER BY order_id
    `
  );

  const archivedOrders = archivedOrdersResult.rows.map(
    (row): OrderWithItems => ({
      ...mapOrder(row),
      items: row.items_snapshot,
    })
  );

  return [
    ...activeOrders.values(),
    ...archivedOrders,
  ];
}
