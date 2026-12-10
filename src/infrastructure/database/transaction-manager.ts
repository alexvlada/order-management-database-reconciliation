
import type { Pool, PoolClient } from "pg";

export type TransactionIsolationLevel =
  | "READ COMMITTED"
  | "REPEATABLE READ"
  | "SERIALIZABLE";

export interface TransactionOptions {
  isolationLevel?: TransactionIsolationLevel;
  readOnly?: boolean;
}

export async function withTransaction<T>(
  pool: Pool,
  callback: (client: PoolClient) => Promise<T>,
  options: TransactionOptions = {}
): Promise<T> {
  const client = await pool.connect();

  let transactionStarted = false;

  const isolationLevel = options.isolationLevel ?? "READ COMMITTED";
  const readOnly = options.readOnly ?? false;

  try {
    await client.query(
      `BEGIN ISOLATION LEVEL ${isolationLevel} ${
        readOnly ? "READ ONLY" : "READ WRITE"
      }`
    );

    transactionStarted = true;

    const result = await callback(client);

    await client.query("COMMIT");
    transactionStarted = false;

    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Transaction rollback failed:", rollbackError);
      }
    }

    throw error;
  } finally {
    client.release();
  }
}
