
import { sourcePool } from "./database-connections.js";
import { withTransaction } from "./transaction-manager.js";

async function testTransactions(): Promise<void> {
  const tableName = `transaction_manager_test_${process.pid}`;

  try {
    await sourcePool.query(`
      CREATE TABLE ${tableName} (
        id INTEGER PRIMARY KEY,
        description TEXT NOT NULL
      )
    `);

    // TEST 1: COMMIT
    await withTransaction(sourcePool, async (client) => {
      await client.query(
        `INSERT INTO ${tableName} (id, description)
         VALUES ($1, $2)`,
        [1, "Committed record"]
      );
    });

    const committedResult = await sourcePool.query(
      `SELECT * FROM ${tableName} WHERE id = $1`,
      [1]
    );

    if (committedResult.rowCount !== 1) {
      throw new Error("COMMIT test failed: record was not saved.");
    }

    console.log("COMMIT TEST: PASSED");

    // TEST 2: ROLLBACK
    try {
      await withTransaction(sourcePool, async (client) => {
        await client.query(
          `INSERT INTO ${tableName} (id, description)
           VALUES ($1, $2)`,
          [2, "This record must be rolled back"]
        );

        throw new Error("Intentional rollback test");
      });
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== "Intentional rollback test"
      ) {
        throw error;
      }
    }

    const rollbackResult = await sourcePool.query(
      `SELECT * FROM ${tableName} WHERE id = $1`,
      [2]
    );

    if (rollbackResult.rowCount !== 0) {
      throw new Error("ROLLBACK test failed: record still exists.");
    }

    console.log("ROLLBACK TEST: PASSED");

    console.log("ALL TRANSACTION TESTS PASSED");
  } catch (error) {
    console.error("Transaction tests failed:", error);
    process.exitCode = 1;
  } finally {
    try {
      await sourcePool.query(`DROP TABLE IF EXISTS ${tableName}`);
    } catch (cleanupError) {
      console.error("Test table cleanup failed:", cleanupError);
      process.exitCode = 1;
    }

    await sourcePool.end();
  }
}

await testTransactions();
