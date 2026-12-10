
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  sourcePool,
  targetPool,
} from "../../../src/infrastructure/database/database-connections.js";
import {
  findAllOrdersWithItems,
  findArchivedOrderWithItems,
  findOrderWithItems,
} from "../../../src/infrastructure/database/repositories/source-order.repository.js";
import { OrderStatus } from "../../../src/domain/order-status.js";
import { withTransaction } from "../../../src/infrastructure/database/transaction-manager.js";

let customerId: string | undefined;
let firstProductId: string | undefined;
let secondProductId: string | undefined;

let orderWithItemsId: string | undefined;
let emptyOrderId: string | undefined;
let missingOrderId: string | undefined;

let firstOrderItemId: string | undefined;
let secondOrderItemId: string | undefined;

let archivedOrderWithItemsId: string | undefined;
let archivedEmptyOrderId: string | undefined;
let archivedFirstOrderItemId: string | undefined;
let archivedSecondOrderItemId: string | undefined;

const orderDate = new Date("2026-11-01T10:00:00.000Z");
const shippingAddress = "Repository Integration Test Address";

describe("Source Order Repository", () => {
  beforeAll(async () => {
    const suffix = randomUUID();

    // Create test customer
    const customerResult = await sourcePool.query(
      `
        INSERT INTO customers (
          first_name,
          last_name,
          email,
          address
        )
        VALUES ($1, $2, $3, $4)
        RETURNING customer_id
      `,
      [
        "Repository",
        "Integration",
        `repository.integration.${suffix}@example.com`,
        shippingAddress,
      ]
    );

    const customerRow = customerResult.rows[0];

    if (!customerRow) {
      throw new Error("Failed to create test customer");
    }

    customerId = String(customerRow.customer_id);

    // Create first test product
    const firstProductResult = await sourcePool.query(
      `
        INSERT INTO products (
          product_name,
          description,
          current_price,
          tax_rate,
          currency_code,
          is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING product_id
      `,
      [
        `Repository Test Product 1 ${suffix}`,
        "First integration test product",
        25.00,
        20.00,
        "EUR",
        true,
      ]
    );

    const firstProductRow = firstProductResult.rows[0];

    if (!firstProductRow) {
      throw new Error("Failed to create first test product");
    }

    firstProductId = String(firstProductRow.product_id);

    // Create second test product
    const secondProductResult = await sourcePool.query(
      `
        INSERT INTO products (
          product_name,
          description,
          current_price,
          tax_rate,
          currency_code,
          is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING product_id
      `,
      [
        `Repository Test Product 2 ${suffix}`,
        "Second integration test product",
        85.00,
        20.00,
        "EUR",
        true,
      ]
    );

    const secondProductRow = secondProductResult.rows[0];

    if (!secondProductRow) {
      throw new Error("Failed to create second test product");
    }

    secondProductId = String(secondProductRow.product_id);

    // Create order with two items
    const orderResult = await sourcePool.query(
      `
        INSERT INTO orders (
          customer_id,
          order_date,
          status,
          discount_percent,
          currency_code,
          shipping_address
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING order_id
      `,
      [
        customerId,
        orderDate,
        OrderStatus.NEW,
        10.00,
        "EUR",
        shippingAddress,
      ]
    );

    const orderRow = orderResult.rows[0];

    if (!orderRow) {
      throw new Error("Failed to create test order");
    }

    orderWithItemsId = String(orderRow.order_id);

    // Create first order item
    const firstItemResult = await sourcePool.query(
      `
        INSERT INTO order_items (
          order_id,
          product_id,
          quantity,
          unit_price,
          tax_rate,
          currency_code
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING order_item_id
      `,
      [orderWithItemsId, firstProductId, 2, 24.00, 20.00, "EUR"]
    );

    const firstItemRow = firstItemResult.rows[0];

    if (!firstItemRow) {
      throw new Error("Failed to create first order item");
    }

    firstOrderItemId = String(firstItemRow.order_item_id);

    // Create second order item
    const secondItemResult = await sourcePool.query(
      `
        INSERT INTO order_items (
          order_id,
          product_id,
          quantity,
          unit_price,
          tax_rate,
          currency_code
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING order_item_id
      `,
      [orderWithItemsId, secondProductId, 1, 80.00, 20.00, "EUR"]
    );

    const secondItemRow = secondItemResult.rows[0];

    if (!secondItemRow) {
      throw new Error("Failed to create second order item");
    }

    secondOrderItemId = String(secondItemRow.order_item_id);

    // Create order without items
    const emptyOrderResult = await sourcePool.query(
      `
        INSERT INTO orders (
          customer_id,
          order_date,
          status,
          discount_percent,
          currency_code,
          shipping_address
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING order_id
      `,
      [
        customerId,
        new Date("2026-11-02T10:00:00.000Z"),
        OrderStatus.NEW,
        0.00,
        "EUR",
        shippingAddress,
      ]
    );

    const emptyOrderRow = emptyOrderResult.rows[0];

    if (!emptyOrderRow) {
      throw new Error("Failed to create empty test order");
    }

    emptyOrderId = String(emptyOrderRow.order_id);

    // Obtain an order ID that does not exist in active orders
    const missingOrderResult = await sourcePool.query(
      `
        SELECT (COALESCE(MAX(order_id), 0) + 1)::TEXT AS missing_order_id
        FROM orders
      `
    );

    const missingOrderRow = missingOrderResult.rows[0];

    if (!missingOrderRow) {
      throw new Error("Failed to obtain missing order ID");
    }

    missingOrderId = String(missingOrderRow.missing_order_id);

    // Reserve IDs for archived orders using the existing identity sequence
    const archivedOrderIdResult = await sourcePool.query(
      `
        SELECT
          nextval(
            pg_get_serial_sequence('orders', 'order_id')::regclass
          )::TEXT AS order_id
      `
    );

    const archivedOrderIdRow = archivedOrderIdResult.rows[0];

    if (!archivedOrderIdRow) {
      throw new Error("Failed to obtain archived order ID");
    }

    archivedOrderWithItemsId = String(archivedOrderIdRow.order_id);

    const archivedEmptyOrderIdResult = await sourcePool.query(
      `
        SELECT
          nextval(
            pg_get_serial_sequence('orders', 'order_id')::regclass
          )::TEXT AS order_id
      `
    );

    const archivedEmptyOrderIdRow = archivedEmptyOrderIdResult.rows[0];

    if (!archivedEmptyOrderIdRow) {
      throw new Error("Failed to obtain archived empty order ID");
    }

    archivedEmptyOrderId = String(archivedEmptyOrderIdRow.order_id);

    // Reserve IDs for archived order items
    const archivedFirstItemIdResult = await sourcePool.query(
      `
        SELECT
          nextval(
            pg_get_serial_sequence('order_items', 'order_item_id')::regclass
          )::TEXT AS order_item_id
      `
    );

    const archivedFirstItemIdRow = archivedFirstItemIdResult.rows[0];

    if (!archivedFirstItemIdRow) {
      throw new Error("Failed to obtain first archived item ID");
    }

    archivedFirstOrderItemId = String(archivedFirstItemIdRow.order_item_id);

    const archivedSecondItemIdResult = await sourcePool.query(
      `
        SELECT
          nextval(
            pg_get_serial_sequence('order_items', 'order_item_id')::regclass
          )::TEXT AS order_item_id
      `
    );

    const archivedSecondItemIdRow = archivedSecondItemIdResult.rows[0];

    if (!archivedSecondItemIdRow) {
      throw new Error("Failed to obtain second archived item ID");
    }

    archivedSecondOrderItemId = String(archivedSecondItemIdRow.order_item_id);

    // Prepare archived order items snapshot
    const itemsSnapshot = [
      {
        orderItemId: archivedFirstOrderItemId,
        orderId: archivedOrderWithItemsId,
        productId: firstProductId,
        quantity: 2,
        unitPrice: "24.00",
        taxRate: "20.00",
        currencyCode: "EUR",
      },
      {
        orderItemId: archivedSecondOrderItemId,
        orderId: archivedOrderWithItemsId,
        productId: secondProductId,
        quantity: 1,
        unitPrice: "80.00",
        taxRate: "20.00",
        currencyCode: "EUR",
      },
    ];

    // Create archived order with two items
    await sourcePool.query(
      `
        INSERT INTO orders_archive (
          order_id,
          customer_id,
          order_date,
          status,
          discount_percent,
          currency_code,
          shipping_address,
          items_snapshot,
          archive_reason
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8::JSONB, $9)
      `,
      [
        archivedOrderWithItemsId,
        customerId,
        orderDate,
        OrderStatus.SHIPPED,
        10.00,
        "EUR",
        shippingAddress,
        JSON.stringify(itemsSnapshot),
        OrderStatus.SHIPPED,
      ]
    );

    // Create archived order with an empty items array
    await sourcePool.query(
      `
        INSERT INTO orders_archive (
          order_id,
          customer_id,
          order_date,
          status,
          discount_percent,
          currency_code,
          shipping_address,
          items_snapshot,
          archive_reason
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8::JSONB, $9)
      `,
      [
        archivedEmptyOrderId,
        customerId,
        new Date("2026-11-03T10:00:00.000Z"),
        OrderStatus.CANCELLED,
        0.00,
        "EUR",
        shippingAddress,
        JSON.stringify([]),
        OrderStatus.CANCELLED,
      ]
    );
  });

  afterAll(async () => {
    // Clean up Target test data
    const targetClient = await targetPool.connect();

    try {
      await targetClient.query("BEGIN");

      // Delete test orders (order lines are deleted automatically)
      const testOrderIds = [
        orderWithItemsId,
        emptyOrderId,
        archivedOrderWithItemsId,
        archivedEmptyOrderId,
      ].filter((id): id is string => id !== undefined);

      if (testOrderIds.length > 0) {
        await targetClient.query(
          `
            DELETE FROM sales_orders
            WHERE source_order_id = ANY($1::BIGINT[])
          `,
          [testOrderIds]
        );
      }

      // Delete test customer
      if (customerId) {
        await targetClient.query(
          `
            DELETE FROM customer_accounts
            WHERE source_customer_id = $1
          `,
          [customerId]
        );
      }

      // Delete test products
      const testProductIds = [firstProductId, secondProductId].filter(
        (id): id is string => id !== undefined
      );

      if (testProductIds.length > 0) {
        await targetClient.query(
          `
            DELETE FROM product_catalog
            WHERE source_product_id = ANY($1::BIGINT[])
          `,
          [testProductIds]
        );
      }

      await targetClient.query("COMMIT");
    } catch (error) {
      await targetClient.query("ROLLBACK");
      throw error;
    } finally {
      targetClient.release();
    }

    // Existing Source cleanup starts here
    const client = await sourcePool.connect();

    try {
      await client.query("BEGIN");

      // Delete archived test orders
      if (archivedOrderWithItemsId) {
        await client.query(
          "DELETE FROM orders_archive WHERE order_id = $1",
          [archivedOrderWithItemsId]
        );
      }

      if (archivedEmptyOrderId) {
        await client.query(
          "DELETE FROM orders_archive WHERE order_id = $1",
          [archivedEmptyOrderId]
        );
      }

      // Delete active test orders
      if (orderWithItemsId) {
        await client.query(
          "DELETE FROM orders WHERE order_id = $1",
          [orderWithItemsId]
        );
      }

      if (emptyOrderId) {
        await client.query(
          "DELETE FROM orders WHERE order_id = $1",
          [emptyOrderId]
        );
      }

      // Delete test products
      if (firstProductId) {
        await client.query(
          "DELETE FROM products WHERE product_id = $1",
          [firstProductId]
        );
      }

      if (secondProductId) {
        await client.query(
          "DELETE FROM products WHERE product_id = $1",
          [secondProductId]
        );
      }

      // Delete test customer
      if (customerId) {
        await client.query(
          "DELETE FROM customers WHERE customer_id = $1",
          [customerId]
        );
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });

  it("should return an existing order with all its items", async () => {
    if (
      !orderWithItemsId ||
      !customerId ||
      !firstProductId ||
      !secondProductId ||
      !firstOrderItemId ||
      !secondOrderItemId
    ) {
      throw new Error("Test data was not initialized");
    }

    const currentOrderId = orderWithItemsId;

    const result = await withTransaction(
      sourcePool,
      (client) => findOrderWithItems(client, currentOrderId),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    expect(result).not.toBeNull();

    if (!result) {
      throw new Error("Expected order was not found");
    }

    expect(result).toEqual({
      orderId: orderWithItemsId,
      customerId,
      orderDate,
      status: OrderStatus.NEW,
      discountPercent: "10.00",
      currencyCode: "EUR",
      shippingAddress,
      items: [
        {
          orderItemId: firstOrderItemId,
          orderId: orderWithItemsId,
          productId: firstProductId,
          quantity: 2,
          unitPrice: "24.00",
          taxRate: "20.00",
          currencyCode: "EUR",
        },
        {
          orderItemId: secondOrderItemId,
          orderId: orderWithItemsId,
          productId: secondProductId,
          quantity: 1,
          unitPrice: "80.00",
          taxRate: "20.00",
          currencyCode: "EUR",
        },
      ],
    });
  });

  it("should return null when the order does not exist", async () => {
    if (!missingOrderId) {
      throw new Error("Missing order ID was not initialized");
    }

    const currentOrderId = missingOrderId;

    const result = await withTransaction(
      sourcePool,
      (client) => findOrderWithItems(client, currentOrderId),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    expect(result).toBeNull();
  });

  it("should return an existing order with an empty items array", async () => {
    if (!emptyOrderId) {
      throw new Error("Empty order ID was not initialized");
    }

    const currentOrderId = emptyOrderId;

    const result = await withTransaction(
      sourcePool,
      (client) => findOrderWithItems(client, currentOrderId),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    expect(result).not.toBeNull();

    if (!result) {
      throw new Error("Expected empty order was not found");
    }

    expect(result.orderId).toBe(emptyOrderId);
    expect(result.items).toEqual([]);
  });

  it("should return an archived order with all its items", async () => {
    if (
      !archivedOrderWithItemsId ||
      !customerId ||
      !firstProductId ||
      !secondProductId ||
      !archivedFirstOrderItemId ||
      !archivedSecondOrderItemId
    ) {
      throw new Error("Archived test data was not initialized");
    }

    const currentArchivedOrderId = archivedOrderWithItemsId;

    const result = await withTransaction(
      sourcePool,
      (client) =>
        findArchivedOrderWithItems(client, currentArchivedOrderId),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    expect(result).not.toBeNull();

    if (!result) {
      throw new Error("Expected archived order was not found");
    }

    expect(result).toEqual({
      orderId: archivedOrderWithItemsId,
      customerId,
      orderDate,
      status: OrderStatus.SHIPPED,
      discountPercent: "10.00",
      currencyCode: "EUR",
      shippingAddress,
      items: [
        {
          orderItemId: archivedFirstOrderItemId,
          orderId: archivedOrderWithItemsId,
          productId: firstProductId,
          quantity: 2,
          unitPrice: "24.00",
          taxRate: "20.00",
          currencyCode: "EUR",
        },
        {
          orderItemId: archivedSecondOrderItemId,
          orderId: archivedOrderWithItemsId,
          productId: secondProductId,
          quantity: 1,
          unitPrice: "80.00",
          taxRate: "20.00",
          currencyCode: "EUR",
        },
      ],
    });
  });

  it("should return null when the archived order does not exist", async () => {
    if (!emptyOrderId) {
      throw new Error("Missing order ID was not initialized");
    }

    const currentOrderId = emptyOrderId;

    const result = await withTransaction(
      sourcePool,
      (client) => findArchivedOrderWithItems(client, currentOrderId),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    expect(result).toBeNull();
  });

  it("should return an archived order with an empty items array", async () => {
    if (!archivedEmptyOrderId) {
      throw new Error("Archived empty order ID was not initialized");
    }

    const currentArchivedOrderId = archivedEmptyOrderId;

    const result = await withTransaction(
      sourcePool,
      (client) =>
        findArchivedOrderWithItems(client, currentArchivedOrderId),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    expect(result).not.toBeNull();

    if (!result) {
      throw new Error("Expected archived empty order was not found");
    }

    expect(result.orderId).toBe(archivedEmptyOrderId);
    expect(result.status).toBe(OrderStatus.CANCELLED);
    expect(result.items).toEqual([]);
  });

  it("should return all active and archived orders", async () => {
    if (!orderWithItemsId || !archivedOrderWithItemsId) {
      throw new Error("Test order IDs were not initialized");
    }

    const currentOrderId = orderWithItemsId;
    const currentArchivedOrderId = archivedOrderWithItemsId;

    const result = await withTransaction(
      sourcePool,
      (client) => findAllOrdersWithItems(client),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    const activeOrder = result.find(
      (order) => order.orderId === currentOrderId
    );

    const archivedOrder = result.find(
      (order) => order.orderId === currentArchivedOrderId
    );

    expect(activeOrder).toBeDefined();
    expect(activeOrder?.status).toBe(OrderStatus.NEW);
    expect(activeOrder?.items).toHaveLength(2);

    expect(archivedOrder).toBeDefined();
    expect(archivedOrder?.status).toBe(OrderStatus.SHIPPED);
    expect(archivedOrder?.items).toHaveLength(2);
  });

  it("should include active orders without items", async () => {
    if (!emptyOrderId) {
      throw new Error("Empty order ID was not initialized");
    }

    const currentOrderId = emptyOrderId;

    const result = await withTransaction(
      sourcePool,
      (client) => findAllOrdersWithItems(client),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    const order = result.find(
      (item) => item.orderId === currentOrderId
    );

    expect(order).toBeDefined();
    expect(order?.items).toEqual([]);
  });

  it("should include archived orders without items", async () => {
    if (!archivedEmptyOrderId) {
      throw new Error("Archived empty order ID was not initialized");
    }

    const currentOrderId = archivedEmptyOrderId;

    const result = await withTransaction(
      sourcePool,
      (client) => findAllOrdersWithItems(client),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    const order = result.find(
      (item) => item.orderId === currentOrderId
    );

    expect(order).toBeDefined();
    expect(order?.status).toBe(OrderStatus.CANCELLED);
    expect(order?.items).toEqual([]);
  });

  it("should return order items ordered by order item ID", async () => {
    if (!orderWithItemsId || !firstOrderItemId || !secondOrderItemId) {
      throw new Error("Test order items were not initialized");
    }

    const currentOrderId = orderWithItemsId;

    const result = await withTransaction(
      sourcePool,
      (client) => findOrderWithItems(client, currentOrderId),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    expect(result).not.toBeNull();

    if (!result) {
      throw new Error("Expected order was not found");
    }

    expect(result.items).toHaveLength(2);
    expect(result.items[0]?.orderItemId).toBe(firstOrderItemId);
    expect(result.items[1]?.orderItemId).toBe(secondOrderItemId);
  });
});
