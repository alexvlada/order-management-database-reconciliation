
import type { PoolClient } from "pg";

import type { TargetCustomerDto } from "../../../etl/dto/target-customer.dto.js";

export async function upsertCustomer(
  client: PoolClient,
  customer: TargetCustomerDto
): Promise<void> {
  await client.query(
    `
      INSERT INTO customer_accounts (
        source_customer_id,
        customer_name,
        contact_email,
        billing_address
      )
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (source_customer_id)
      DO UPDATE SET
        customer_name = EXCLUDED.customer_name,
        contact_email = EXCLUDED.contact_email,
        billing_address = EXCLUDED.billing_address,
        imported_at = CURRENT_TIMESTAMP
    `,
    [
      customer.sourceCustomerId,
      customer.customerName,
      customer.contactEmail,
      customer.billingAddress,
    ]
  );
}
