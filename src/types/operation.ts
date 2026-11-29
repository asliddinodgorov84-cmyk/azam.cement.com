export type OperationType = 'in' | 'sale' | 'debt';

export type Unit = 'ton' | 'pcs';

export type OperationStatus = 'active' | 'corrected';

/** Snapshot of mutable fields before a correction was applied. */
export interface CorrectionPreviousValues {
  counterparty: string;
  productId: string;
  unit: Unit;
  quantity: number;
  amount: number;
  debtDueAt?: string;
  type: OperationType;
}

export interface CorrectionAuditEntry {
  reason: string;
  previous: CorrectionPreviousValues;
  /** ISO-8601 timestamp when the correction was recorded. */
  timestamp: string;
  /** Operator who applied the correction. */
  operator: string;
}

interface OperationBase {
  id: string;
  counterparty: string;
  productId: string;
  unit: Unit;
  quantity: number;
  amount: number;
  operatorName: string;
  /** ISO-8601 created timestamp. */
  createdAt: string;
  status: OperationStatus;
  corrections: CorrectionAuditEntry[];
}

export interface InOperation extends OperationBase {
  type: 'in';
  debtDueAt?: never;
}

export interface SaleOperation extends OperationBase {
  type: 'sale';
  debtDueAt?: never;
}

export interface DebtOperation extends OperationBase {
  type: 'debt';
  /** ISO-8601 due date; required for debt operations. */
  debtDueAt: string;
}

export type Operation = InOperation | SaleOperation | DebtOperation;
