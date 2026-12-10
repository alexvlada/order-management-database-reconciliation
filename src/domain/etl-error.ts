
export enum EtlErrorType {
  VALIDATION = "VALIDATION",
  TRANSFORMATION = "TRANSFORMATION",
  DATABASE = "DATABASE",
  DUPLICATE = "DUPLICATE",
  MISSING_REFERENCE = "MISSING_REFERENCE",
  UNKNOWN = "UNKNOWN"
}

export enum EtlErrorSeverity {
  WARNING = "WARNING",
  ERROR = "ERROR",
  CRITICAL = "CRITICAL"
}

export interface EtlError {
  errorId: string;
  batchId: string;
  errorType: EtlErrorType;
  severity: EtlErrorSeverity;
  entityName: string;
  sourceRecordId: string | null;
  message: string;
  details: Record<string, unknown> | null;
  occurredAt: Date;
}
