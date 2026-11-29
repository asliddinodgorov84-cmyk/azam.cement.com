/**
 * Typed operator API facade.
 * Mock-backed in-memory session now — swap bodies to HTTP later; keep signatures.
 */
import { mockLoaders, mockOperations, mockProducts } from '../mocks';
import type { Loader } from '../types/loader';
import type { LoaderWorkJob } from '../types/loader-job';
import type { Operation, OperationType, Unit } from '../types/operation';
import type { Product } from '../types/product';
import {
  applyCorrection,
  type CorrectionFields,
} from '../lib/corrections';
import {
  buildOperation,
  type OperationSubmitPayload,
} from '../lib/operations';
import { applyStockDelta, hasEnoughStock } from '../lib/stock';

export type CreateOperationInput = OperationSubmitPayload;

export interface CreateOperationResult {
  operation: Operation;
  products: Product[];
}

export interface CorrectOperationResult {
  operation: Operation;
  products: Product[];
}

export interface OperatorApi {
  getProducts(): Promise<Product[]>;
  getOperations(): Promise<Operation[]>;
  getLoaders(): Promise<Loader[]>;
  getLoaderJobs(): Promise<LoaderWorkJob[]>;
  createOperation(
    input: CreateOperationInput,
    operatorName: string,
  ): Promise<CreateOperationResult>;
  correctOperation(
    operationId: string,
    fields: CorrectionFields,
    reason: string,
    operatorName: string,
  ): Promise<CorrectOperationResult>;
  addLoaderWork(job: LoaderWorkJob): Promise<LoaderWorkJob>;
}

export type ApiErrorCode =
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'OVERSELL'
  | 'UNKNOWN';

export class ApiError extends Error {
  code: ApiErrorCode;

  constructor(message: string, code: ApiErrorCode = 'UNKNOWN') {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

function cloneProducts(list: Product[]): Product[] {
  return list.map((p) => ({ ...p }));
}

function cloneOperations(list: Operation[]): Operation[] {
  return list.map((o) => ({
    ...o,
    corrections: o.corrections.map((c) => ({
      ...c,
      previous: { ...c.previous },
    })),
  }));
}

function cloneJobs(list: LoaderWorkJob[]): LoaderWorkJob[] {
  return list.map((j) => ({
    ...j,
    assignments: j.assignments.map((a) => ({ ...a })),
  }));
}

function nextOpId(ops: Operation[]): string {
  return `op-session-${ops.length + 1}-${Date.now().toString(36)}`;
}

/** In-memory mock implementation — replace with fetch() later. */
export function createMockOperatorApi(seed?: {
  products?: Product[];
  operations?: Operation[];
  loaders?: Loader[];
  loaderJobs?: LoaderWorkJob[];
}): OperatorApi {
  let products = cloneProducts(seed?.products ?? mockProducts);
  let operations = cloneOperations(seed?.operations ?? mockOperations);
  let loaders = (seed?.loaders ?? mockLoaders).map((l) => ({ ...l }));
  let loaderJobs = cloneJobs(seed?.loaderJobs ?? []);

  return {
    async getProducts() {
      return cloneProducts(products);
    },

    async getOperations() {
      return cloneOperations(operations);
    },

    async getLoaders() {
      return loaders.map((l) => ({ ...l }));
    },

    async getLoaderJobs() {
      return cloneJobs(loaderJobs);
    },

    async createOperation(input, operatorName) {
      if (!input.counterparty?.trim()) {
        throw new ApiError('Укажите контрагента', 'VALIDATION');
      }
      if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
        throw new ApiError('Количество должно быть > 0', 'VALIDATION');
      }
      if (!Number.isFinite(input.amount) || input.amount < 0) {
        throw new ApiError('Сумма должна быть ≥ 0', 'VALIDATION');
      }
      if (input.type === 'debt' && !input.debtDueAt) {
        throw new ApiError('Для долга нужен срок возврата', 'VALIDATION');
      }

      const product = products.find((p) => p.id === input.productId);
      if (!product) {
        throw new ApiError('Продукт не найден', 'NOT_FOUND');
      }

      if (
        input.type !== 'in' &&
        !hasEnoughStock(product, input.quantity, input.unit)
      ) {
        throw new ApiError('Недостаточно остатка на складе', 'OVERSELL');
      }

      const operation = buildOperation(
        {
          ...input,
          counterparty: input.counterparty.trim(),
          quantity:
            input.unit === 'pcs' ? Math.round(input.quantity) : input.quantity,
          amount: Number(input.amount.toFixed(2)),
        },
        operatorName,
        nextOpId(operations),
        new Date().toISOString(),
      );

      products = products.map((p) =>
        p.id === input.productId
          ? applyStockDelta(p, input.type, operation.quantity, input.unit)
          : p,
      );
      operations = [operation, ...operations];

      return {
        operation: { ...operation, corrections: [...operation.corrections] },
        products: cloneProducts(products),
      };
    },

    async correctOperation(operationId, fields, reason, operatorName) {
      if (!reason.trim()) {
        throw new ApiError('Причина корректировки обязательна', 'VALIDATION');
      }
      if (!fields.counterparty.trim()) {
        throw new ApiError('Укажите контрагента', 'VALIDATION');
      }
      if (!Number.isFinite(fields.quantity) || fields.quantity <= 0) {
        throw new ApiError('Количество должно быть > 0', 'VALIDATION');
      }
      if (fields.type === 'debt' && !fields.debtDueAt) {
        throw new ApiError('Для долга нужен срок возврата', 'VALIDATION');
      }

      const target = operations.find((o) => o.id === operationId);
      if (!target) {
        throw new ApiError('Операция не найдена', 'NOT_FOUND');
      }

      // Preview stock after reverse+apply to reject oversell.
      const preview = applyCorrection(
        target,
        fields,
        reason,
        operatorName,
        products,
      );
      const touched = preview.products.find((p) => p.id === fields.productId);
      if (
        fields.type !== 'in' &&
        touched &&
        (fields.unit === 'ton'
          ? touched.stockTons < 0
          : touched.stockPcs < 0)
      ) {
        throw new ApiError(
          'Корректировка привела бы к отрицательному остатку',
          'OVERSELL',
        );
      }

      products = preview.products;
      operations = operations.map((o) =>
        o.id === operationId ? preview.operation : o,
      );

      return {
        operation: preview.operation,
        products: cloneProducts(products),
      };
    },

    async addLoaderWork(job) {
      if (!job.assignments.length) {
        throw new ApiError('Нужен хотя бы один грузчик с объёмом', 'VALIDATION');
      }
      if (job.assignments.some((a) => a.quantity <= 0)) {
        throw new ApiError('Объём грузчика должен быть > 0', 'VALIDATION');
      }
      const stored: LoaderWorkJob = {
        ...job,
        assignments: job.assignments.map((a) => ({ ...a })),
      };
      loaderJobs = [stored, ...loaderJobs];
      return {
        ...stored,
        assignments: stored.assignments.map((a) => ({ ...a })),
      };
    },
  };
}

/** Default singleton for the operator screen session. */
export const operatorApi: OperatorApi = createMockOperatorApi();

/** Re-export helpers useful when swapping to HTTP clients. */
export type { CorrectionFields, OperationType, Unit };
