
import type { PoolClient } from "pg";

import type { TargetProductDto } from "../../../etl/dto/target-product.dto.js";

export async function upsertProduct(
  client: PoolClient,
  product: TargetProductDto
): Promise<void> {
  await client.query(
    `
      INSERT INTO product_catalog (
        source_product_id,
        product_name,
        description,
        current_price,
        tax_rate,
        currency,
        is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (source_product_id)
      DO UPDATE SET
        product_name = EXCLUDED.product_name,
        description = EXCLUDED.description,
        current_price = EXCLUDED.current_price,
        tax_rate = EXCLUDED.tax_rate,
        currency = EXCLUDED.currency,
        is_active = EXCLUDED.is_active,
        imported_at = CURRENT_TIMESTAMP
    `,
    [
      product.sourceProductId,
      product.productName,
      product.description,
      product.currentPrice,
      product.taxRate,
      product.currency,
      product.isActive,
    ]
  );
}
