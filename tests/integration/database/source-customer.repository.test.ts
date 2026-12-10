
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { sourcePool } from "../../../src/infrastructure/database/database-connections.js";
import { findAllCustomers } from "../../../src/infrastructure/database/repositories/source-customer.repository.js";
import { withTransaction } from "../../../src/infrastructure/database/transaction-manager.js";

let firstCustomerId: string | undefined;
let secondCustomerId: string | undefined;

describe("Source Customer Repository", () => {
  beforeAll(async () => {
    const suffix = randomUUID();

    const firstCustomerResult = await sourcePool.query(
      `
        INSERT INTO customers (
          first_name,
          last_name,
          email,
          phone,
          address
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING customer_id
      `,
      [
        "Repository",
        "Integration",
        `repository.customer.1.${suffix}@example.com`,
        "+381601234567",
        "First Integration Test Address",
      ]
    );

    const firstCustomerRow = firstCustomerResult.rows[0];

    if (!firstCustomerRow) {
      throw new Error("Failed to create first test customer");
    }

    firstCustomerId = String(firstCustomerRow.customer_id);

    const secondCustomerResult = await sourcePool.query(
      `
        INSERT INTO customers (
          first_name,
          last_name,
          email,
          phone,
          address
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING customer_id
      `,
      [
        "Repository",
        "Integration",
        `repository.customer.2.${suffix}@example.com`,
        null,
        "Second Integration Test Address",
      ]
    );

    const secondCustomerRow = secondCustomerResult.rows[0];

    if (!secondCustomerRow) {
      throw new Error("Failed to create second test customer");
    }

    secondCustomerId = String(secondCustomerRow.customer_id);
  });

  afterAll(async () => {
    const client = await sourcePool.connect();

    try {
      await client.query("BEGIN");

      if (firstCustomerId) {
        await client.query(
          "DELETE FROM customers WHERE customer_id = $1",
          [firstCustomerId]
        );
      }

      if (secondCustomerId) {
        await client.query(
          "DELETE FROM customers WHERE customer_id = $1",
          [secondCustomerId]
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

  it("should return all customers and map their fields correctly", async () => {
    if (!firstCustomerId || !secondCustomerId) {
      throw new Error("Test customers were not initialized");
    }

    const result = await withTransaction(
      sourcePool,
      (client) => findAllCustomers(client),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    const firstCustomer = result.find(
      (customer) => customer.customerId === firstCustomerId
    );

    const secondCustomer = result.find(
      (customer) => customer.customerId === secondCustomerId
    );

    expect(firstCustomer).toBeDefined();
    expect(firstCustomer).toMatchObject({
      customerId: firstCustomerId,
      firstName: "Repository",
      lastName: "Integration",
      email: expect.stringContaining("repository.customer.1."),
      phone: "+381601234567",
      address: "First Integration Test Address",
    });
    expect(firstCustomer?.createdAt).toBeInstanceOf(Date);

    expect(secondCustomer).toBeDefined();
    expect(secondCustomer).toMatchObject({
      customerId: secondCustomerId,
      firstName: "Repository",
      lastName: "Integration",
      email: expect.stringContaining("repository.customer.2."),
      phone: null,
      address: "Second Integration Test Address",
    });
    expect(secondCustomer?.createdAt).toBeInstanceOf(Date);
  });

  it("should return customers ordered by customer ID", async () => {
    if (!firstCustomerId || !secondCustomerId) {
      throw new Error("Test customers were not initialized");
    }

    const result = await withTransaction(
      sourcePool,
      (client) => findAllCustomers(client),
      {
        isolationLevel: "REPEATABLE READ",
        readOnly: true,
      }
    );

    const firstIndex = result.findIndex(
      (customer) => customer.customerId === firstCustomerId
    );

    const secondIndex = result.findIndex(
      (customer) => customer.customerId === secondCustomerId
    );

    expect(firstIndex).toBeGreaterThanOrEqual(0);
    expect(secondIndex).toBeGreaterThan(firstIndex);
  });
});
