import type { Operation, OperationType, Unit } from '../types/operation';

export interface OperationSubmitPayload {
  type: OperationType;
  productId: string;
  counterparty: string;
  unit: Unit;
  quantity: number;
  amount: number;
  debtDueAt?: string;
}

/** Build a full Operation record from a create payload. */
export function buildOperation(
  payload: OperationSubmitPayload,
  operatorName: string,
  id: string,
  createdAt: string,
): Operation {
  const base = {
    id,
    counterparty: payload.counterparty,
    productId: payload.productId,
    unit: payload.unit,
    quantity: payload.quantity,
    amount: payload.amount,
    operatorName,
    createdAt,
    status: 'active' as const,
    corrections: [],
  };

  if (payload.type === 'debt') {
    return {
      ...base,
      type: 'debt',
      debtDueAt: payload.debtDueAt!,
    };
  }

  if (payload.type === 'in') {
    return { ...base, type: 'in' };
  }

  return { ...base, type: 'sale' };
}
