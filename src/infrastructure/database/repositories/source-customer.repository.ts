
import type { PoolClient, QueryResultRow } from "pg";

import type { Customer } from "../../../domain/customer.js";

interface CustomerRow extends QueryResultRow {
  customer_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  address: string;
  created_at: Date;
}

function mapCustomer(row: CustomerRow): Customer {
  return {
    customerId: row.customer_id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    createdAt: row.created_at,
  };
}

export async function findAllCustomers(
  client: PoolClient
): Promise<Customer[]> {
  const result = await client.query<CustomerRow>(
    `
      SELECT
        customer_id,
        first_name,
        last_name,
        email,
        phone,
        address,
        created_at
      FROM customers
      ORDER BY customer_id
    `
  );

  return result.rows.map(mapCustomer);
}
