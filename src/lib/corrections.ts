import type {
  CorrectionAuditEntry,
  CorrectionPreviousValues,
  DebtOperation,
  InOperation,
  Operation,
  OperationType,
  SaleOperation,
  Unit,
} from '../types/operation';
import type { Product } from '../types/product';
import { applyStockDelta } from './stock';

export interface CorrectionFields {
  type: OperationType;
  counterparty: string;
  productId: string;
  unit: Unit;
  quantity: number;
  amount: number;
  debtDueAt?: string;
}

function snapshot(op: Operation): CorrectionPreviousValues {
  return {
    type: op.type,
    counterparty: op.counterparty,
    productId: op.productId,
    unit: op.unit,
    quantity: op.quantity,
    amount: op.amount,
    debtDueAt: op.type === 'debt' ? op.debtDueAt : undefined,
  };
}

/** Reverse stock effect of an operation (undo before re-applying corrected values). */
export function reverseStockDelta(
  product: Product,
  type: OperationType,
  quantity: number,
  unit: Unit,
): Product {
  // Undo: inbound → remove; sale/debt → add back.
  if (type === 'in') {
    return applyStockDelta(product, 'sale', quantity, unit);
  }
  return applyStockDelta(product, 'in', quantity, unit);
}

/**
 * Apply a correction: append audit entry, set status corrected,
 * return updated operation + product stock adjustments.
 */
export function applyCorrection(
  op: Operation,
  fields: CorrectionFields,
  reason: string,
  operator: string,
  products: Product[],
  timestamp = new Date().toISOString(),
): { operation: Operation; products: Product[] } {
  const previous = snapshot(op);
  const entry: CorrectionAuditEntry = {
    reason: reason.trim(),
    previous,
    timestamp,
    operator,
  };

  let nextProducts = products.map((p) => ({ ...p }));

  // Undo previous stock impact on the old product.
  nextProducts = nextProducts.map((p) =>
    p.id === previous.productId
      ? reverseStockDelta(p, previous.type, previous.quantity, previous.unit)
      : p,
  );

  // Apply new stock impact on the (possibly new) product.
  nextProducts = nextProducts.map((p) =>
    p.id === fields.productId
      ? applyStockDelta(p, fields.type, fields.quantity, fields.unit)
      : p,
  );

  const base = {
    id: op.id,
    counterparty: fields.counterparty.trim(),
    productId: fields.productId,
    unit: fields.unit,
    quantity: fields.quantity,
    amount: fields.amount,
    operatorName: op.operatorName,
    createdAt: op.createdAt,
    status: 'corrected' as const,
    corrections: [...op.corrections, entry],
  };

  let operation: Operation;
  if (fields.type === 'debt') {
    operation = {
      ...base,
      type: 'debt',
      debtDueAt: fields.debtDueAt!,
    } satisfies DebtOperation;
  } else if (fields.type === 'in') {
    operation = { ...base, type: 'in' } satisfies InOperation;
  } else {
    operation = { ...base, type: 'sale' } satisfies SaleOperation;
  }

  return { operation, products: nextProducts };
}

/** Cash movement: in adds purchase cost (outflow of goods in), sale/debt add revenue. */
export function operationCashDelta(op: Operation): number {
  if (op.type === 'in') return -op.amount;
  return op.amount;
}

export function sessionCashTotal(operations: Operation[]): number {
  return Number(
    operations.reduce((sum, op) => sum + operationCashDelta(op), 0).toFixed(2),
  );
}
