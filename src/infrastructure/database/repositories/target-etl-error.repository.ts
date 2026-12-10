
import type { PoolClient } from "pg";

export type EtlErrorType =
  | "VALIDATION"
  | "TRANSFORMATION"
  | "DATABASE"
  | "DUPLICATE"
  | "MISSING_REFERENCE"
  | "UNKNOWN";

export type EtlErrorSeverity =
  | "WARNING"
  | "ERROR"
  | "CRITICAL";

export interface CreateEtlErrorInput {
  batchId: string;
  errorType: EtlErrorType;
  severity: EtlErrorSeverity;
  entityName: string;
  sourceRecordId?: string;
  message: string;
  details?: Record<string, unknown>;
}

export async function createEtlError(
  client: PoolClient,
  input: CreateEtlErrorInput
): Promise<void> {
  await client.query(
    `
      INSERT INTO etl_error_log (
        batch_id,
        error_type,
        severity,
        entity_name,
        source_record_id,
        message,
        details
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `,
    [
      input.batchId,
      input.errorType,
      input.severity,
      input.entityName,
      input.sourceRecordId ?? null,
      input.message,
      input.details ? JSON.stringify(input.details) : null,
    ]
  );
}
