
export enum EtlBatchStatus {
  RUNNING = "RUNNING",
  COMPLETED = "COMPLETED",
  COMPLETED_WITH_ERRORS = "COMPLETED_WITH_ERRORS",
  FAILED = "FAILED"
}

export enum EtlMode {
  FULL = "FULL",
  INCREMENTAL = "INCREMENTAL"
}

export interface EtlBatch {
  batchId: string;
  mode: EtlMode;
  status: EtlBatchStatus;
  startedAt: Date;
  finishedAt: Date | null;
  totalRecords: number;
  processedRecords: number;
  successfulRecords: number;
  failedRecords: number;
  errorMessage: string | null;
}
