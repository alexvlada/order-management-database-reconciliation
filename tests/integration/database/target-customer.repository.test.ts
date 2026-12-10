
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { targetPool } from "../../../src/infrastructure/database/database-connections.js";
import { upsertCustomer } from "../../../src/infrastructure/database/repositories/target-customer.repository.js";
import type { Customer } from "../../../src/domain/customer.js";
import { withTransaction } from "../../../src/infrastructure/database/transaction-manager.js";
import { transformCustomer } from "../../../src/etl/customer-transformation.service.js";

let testCustomer: Customer;
let sourceCustomerId: string | undefined;

describe("Target Customer Repository", () => {
  beforeAll(() => {
    const suffix = randomUUID();

    sourceCustomerId = `9${Date.now()}`;

    testCustomer = {
      customerId: sourceCustomerId,
      firstName: "Repository",
      lastName: "Integration",
      email: `target.customer.${suffix}@example.com`,
      phone: "+381601234567",
      address: "Target Integration Test Address",
      createdAt: new Date(),
    };
  });

  afterAll(async () => {
    if (!sourceCustomerId) {
      return;
    }

    await targetPool.query(
      "DELETE FROM customer_accounts WHERE source_customer_id = $1",
      [sourceCustomerId]
    );
  });

  it("should insert a new customer", async () => {
    await withTransaction(targetPool, async (client) => {
      await upsertCustomer(client, transformCustomer(testCustomer));

      const result = await client.query(
        `
          SELECT
            account_id,
            source_customer_id,
            customer_name,
            contact_email,
            billing_address,
            imported_at
          FROM customer_accounts
          WHERE source_customer_id = $1
        `,
        [sourceCustomerId]
      );

      expect(result.rows).toHaveLength(1);
      expect(result.rows[0]).toMatchObject({
        source_customer_id: sourceCustomerId,
        customer_name: "Repository Integration",
        contact_email: testCustomer.email,
        billing_address: testCustomer.address,
      });
      expect(result.rows[0].account_id).toBeDefined();
      expect(result.rows[0].imported_at).toBeInstanceOf(Date);
    });
  });

  it("should not create duplicate customers when inserting the same customer again", async () => {
    await withTransaction(targetPool, async (client) => {
    await upsertCustomer(client, transformCustomer(testCustomer));

      const result = await client.query(
        `
          SELECT account_id
          FROM customer_accounts
          WHERE source_customer_id = $1
        `,
        [sourceCustomerId]
      );

      expect(result.rows).toHaveLength(1);
    });
  });

  it("should update an existing customer without changing its account ID", async () => {
    const updatedCustomer: Customer = {
      ...testCustomer,
      firstName: "Updated",
      lastName: "Customer",
      email: "updated.customer@example.com",
      address: "Updated Target Integration Test Address",
    };

    await withTransaction(targetPool, async (client) => {
      const initialResult = await client.query(
        `
          SELECT account_id
          FROM customer_accounts
          WHERE source_customer_id = $1
        `,
        [sourceCustomerId]
      );

      const initialAccountId = initialResult.rows[0]?.account_id;

      await upsertCustomer(client, transformCustomer(updatedCustomer));

      const updatedResult = await client.query(
        `
          SELECT
            account_id,
            customer_name,
            contact_email,
            billing_address
          FROM customer_accounts
          WHERE source_customer_id = $1
        `,
        [sourceCustomerId]
      );

      expect(updatedResult.rows).toHaveLength(1);
      expect(updatedResult.rows[0]).toMatchObject({
        account_id: initialAccountId,
        customer_name: "Updated Customer",
        contact_email: "updated.customer@example.com",
        billing_address: "Updated Target Integration Test Address",
      });
    });
  });
});
