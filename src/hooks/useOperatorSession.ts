import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Loader } from '../types/loader';
import type { LoaderWorkJob } from '../types/loader-job';
import type { Operation, Unit } from '../types/operation';
import type { Product } from '../types/product';
import type { CorrectionFields } from '../lib/corrections';
import { sessionCashTotal } from '../lib/corrections';
import type { OperationSubmitPayload } from '../lib/operations';
import {
  ApiError,
  operatorApi,
  type OperatorApi,
} from '../services/api';

const OPERATOR_NAME = 'Farhod Saidov';

function uniqueCounterparties(ops: Operation[]): string[] {
  const set = new Set(ops.map((o) => o.counterparty));
  return [...set].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function useOperatorSession(api: OperatorApi = operatorApi) {
  const [products, setProducts] = useState<Product[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [loaders, setLoaders] = useState<Loader[]>([]);
  const [loaderJobs, setLoaderJobs] = useState<LoaderWorkJob[]>([]);
  const [unit, setUnit] = useState<Unit>('ton');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [p, o, l, j] = await Promise.all([
          api.getProducts(),
          api.getOperations(),
          api.getLoaders(),
          api.getLoaderJobs(),
        ]);
        if (cancelled) return;
        setProducts(p);
        setOperations(o);
        setLoaders(l);
        setLoaderJobs(j);
        setReady(true);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Ошибка загрузки');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  const counterparties = useMemo(
    () => uniqueCounterparties(operations),
    [operations],
  );

  const cashTotal = useMemo(() => sessionCashTotal(operations), [operations]);

  const loaderPayTotal = useMemo(
    () =>
      Number(
        loaderJobs
          .flatMap((j) => j.assignments)
          .reduce((s, a) => s + a.earnings, 0)
          .toFixed(2),
      ),
    [loaderJobs],
  );

  const createOperation = useCallback(
    async (payload: OperationSubmitPayload) => {
      setError(null);
      try {
        const result = await api.createOperation(payload, OPERATOR_NAME);
        setProducts(result.products);
        setOperations(await api.getOperations());
        return result;
      } catch (e) {
        const msg =
          e instanceof ApiError
            ? e.message
            : e instanceof Error
              ? e.message
              : 'Не удалось создать операцию';
        setError(msg);
        throw e;
      }
    },
    [api],
  );

  const correctOperation = useCallback(
    async (
      operationId: string,
      fields: CorrectionFields,
      reason: string,
    ) => {
      setError(null);
      try {
        const result = await api.correctOperation(
          operationId,
          fields,
          reason,
          OPERATOR_NAME,
        );
        setProducts(result.products);
        setOperations(await api.getOperations());
        return result;
      } catch (e) {
        const msg =
          e instanceof ApiError
            ? e.message
            : e instanceof Error
              ? e.message
              : 'Не удалось скорректировать';
        setError(msg);
        throw e;
      }
    },
    [api],
  );

  const addLoaderWork = useCallback(
    async (job: LoaderWorkJob) => {
      setError(null);
      try {
        await api.addLoaderWork(job);
        setLoaderJobs(await api.getLoaderJobs());
      } catch (e) {
        const msg =
          e instanceof ApiError
            ? e.message
            : e instanceof Error
              ? e.message
              : 'Не удалось записать смену';
        setError(msg);
        throw e;
      }
    },
    [api],
  );

  return {
    ready,
    error,
    clearError: () => setError(null),
    operatorName: OPERATOR_NAME,
    products,
    operations,
    loaders,
    loaderJobs,
    unit,
    setUnit,
    counterparties,
    cashTotal,
    loaderPayTotal,
    createOperation,
    correctOperation,
    addLoaderWork,
  };
}
