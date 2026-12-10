
import type { Customer } from "../../domain/customer.js";
import type { Product } from "../../domain/product.js";
import type { OrderWithItems } from "../../domain/order.js";

import { sourcePool } from "../../infrastructure/database/database-connections.js";
import { findAllCustomers } from "../../infrastructure/database/repositories/source-customer.repository.js";
import { findAllProducts } from "../../infrastructure/database/repositories/source-product.repository.js";
import { findAllOrdersWithItems } from "../../infrastructure/database/repositories/source-order.repository.js";
import { withTransaction } from "../../infrastructure/database/transaction-manager.js";

export interface SourceData {
  customers: Customer[];
  products: Product[];
  orders: OrderWithItems[];
}

export async function extractSourceData(): Promise<SourceData> {
  return withTransaction(
    sourcePool,
    async (client) => {
      const customers = await findAllCustomers(client);
      const products = await findAllProducts(client);
      const orders = await findAllOrdersWithItems(client);

      return {
        customers,
        products,
        orders,
      };
    },
    {
      isolationLevel: "REPEATABLE READ",
      readOnly: true,
    }
  );
}
