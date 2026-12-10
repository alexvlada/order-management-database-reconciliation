
import { sourcePool, targetPool } from "./database-connections.js";

async function testConnections(): Promise<void> {
  try {
    const sourceResult = await sourcePool.query(`
      SELECT
        current_database() AS database_name,
        current_user AS database_user,
        version() AS database_version
    `);

    console.log("SOURCE DATABASE:");
    console.log(sourceResult.rows[0]);

    const targetResult = await targetPool.query(`
      SELECT
        current_database() AS database_name,
        current_user AS database_user,
        version() AS database_version
    `);

    console.log("TARGET DATABASE:");
    console.log(targetResult.rows[0]);
  } catch (error) {
    console.error("Database connection test failed:", error);
    process.exitCode = 1;
  } finally {
    await Promise.all([
      sourcePool.end(),
      targetPool.end(),
    ]);
  }
}

await testConnections();
