
import type { PoolClient } from "pg";

export type EtlBatchMode = "FULL" | "INCREMENTAL";

export type EtlBatchStatus =
  | "RUNNING"
  | "COMPLETED"
  | "COMPLETED_WITH_ERRORS"
  | "FAILED";

export interface CreateEtlBatchInput {
  mode: EtlBatchMode;
}

export interface CompleteEtlBatchInput {
  batchId: string;
  status: Exclude<EtlBatchStatus, "RUNNING">;
  totalRecords: number;
  successfulRecords: number;
  failedRecords: number;
  errorMessage?: string;
}

export async function createEtlBatch(
  client: PoolClient,
  input: CreateEtlBatchInput
): Promise<string> {
  const result = await client.query<{ batch_id: string }>(
    `
      INSERT INTO etl_batch_log (
        mode,
        batch_status
      )
      VALUES ($1, 'RUNNING')
      RETURNING batch_id
    `,
    [input.mode]
  );

  return result.rows[0]!.batch_id;
}

export async function completeEtlBatch(
  client: PoolClient,
  input: CompleteEtlBatchInput
): Promise<void> {
  const processedRecords =
    input.successfulRecords + input.failedRecords;

  await client.query(
    `
      UPDATE etl_batch_log
      SET
        batch_status = $2,
        finished_at = CURRENT_TIMESTAMP,
        total_records = $3,
        processed_records = $4,
        successful_records = $5,
        failed_records = $6,
        error_message = $7
      WHERE batch_id = $1
    `,
    [
      input.batchId,
      input.status,
      input.totalRecords,
      processedRecords,
      input.successfulRecords,
      input.failedRecords,
      input.errorMessage ?? null,
    ]
  );
}
