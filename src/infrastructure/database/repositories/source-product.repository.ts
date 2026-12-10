
import type { PoolClient, QueryResultRow } from "pg";

import type { Product } from "../../../domain/product.js";

interface ProductRow extends QueryResultRow {
  product_id: string;
  product_name: string;
  description: string | null;
  current_price: string;
  tax_rate: string;
  currency_code: string;
  is_active: boolean;
  created_at: Date;
}

function mapProduct(row: ProductRow): Product {
  return {
    productId: row.product_id,
    productName: row.product_name,
    description: row.description,
    currentPrice: row.current_price,
    taxRate: row.tax_rate,
    currencyCode: row.currency_code,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

export async function findAllProducts(
  client: PoolClient
): Promise<Product[]> {
  const result = await client.query<ProductRow>(
    `
      SELECT
        product_id,
        product_name,
        description,
        current_price,
        tax_rate,
        currency_code,
        is_active,
        created_at
      FROM products
      ORDER BY product_id
    `
  );

  return result.rows.map(mapProduct);
}
