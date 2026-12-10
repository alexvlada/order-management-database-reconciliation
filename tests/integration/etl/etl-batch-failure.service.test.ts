
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../src/etl/services/source-data-extraction.service.js", () => ({
  extractSourceData: vi.fn().mockRejectedValue(
    new Error("Simulated source extraction failure")
  ),
}));

import { runEtl } from "../../../src/etl/services/etl-orchestration.service.js";
import { targetPool } from "../../../src/infrastructure/database/database-connections.js";

describe("ETL Batch Failure Handling", () => {
  it("should mark the batch as FAILED when source extraction fails", async () => {
    const previousBatchResult = await targetPool.query(
      `
        SELECT COALESCE(MAX(batch_id), 0)::TEXT AS last_batch_id
        FROM etl_batch_log
      `
    );

    const previousBatchId = previousBatchResult.rows[0].last_batch_id;

    await expect(runEtl()).rejects.toThrow(
      "Simulated source extraction failure"
    );

    const batchResult = await targetPool.query(
      `
        SELECT *
        FROM etl_batch_log
        WHERE batch_id > $1
        ORDER BY batch_id DESC
        LIMIT 1
      `,
      [previousBatchId]
    );

    expect(batchResult.rows).toHaveLength(1);

    const batch = batchResult.rows[0];

    expect(batch.batch_status).toBe("FAILED");
    expect(batch.finished_at).not.toBeNull();
    expect(batch.total_records).toBe(0);
    expect(batch.processed_records).toBe(0);
    expect(batch.successful_records).toBe(0);
    expect(batch.failed_records).toBe(0);

    const errorResult = await targetPool.query(
      `
        SELECT *
        FROM etl_error_log
        WHERE batch_id = $1
      `,
      [batch.batch_id]
    );

    expect(errorResult.rows).toHaveLength(1);

    const error = errorResult.rows[0];

    expect(error.error_type).toBe("DATABASE");
    expect(error.severity).toBe("CRITICAL");
    expect(error.entity_name).toBe("SOURCE_DATA");
    expect(error.message).toBe("Simulated source extraction failure");
    expect(error.details).toEqual({
      phase: "source_extraction",
    });
  });
});
