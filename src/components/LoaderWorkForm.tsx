import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import type { Loader } from '../types/loader';
import type { LoaderVolumeMode } from '../types/loader-job';
import type { Operation, Unit } from '../types/operation';
import type { Product } from '../types/product';
import {
  buildAssignments,
  createLoaderWorkJob,
  previewEarnings,
  splitVolume,
} from '../lib/loader-jobs';
import type { LoaderWorkJob } from '../types/loader-job';
import { convertQuantity } from '../utils/units';

export interface LoaderWorkSubmitPayload {
  job: LoaderWorkJob;
}

interface LoaderWorkFormProps {
  loaders: Loader[];
  products: Product[];
  operations: Operation[];
  unit: Unit;
  operatorName: string;
  onSubmit: (payload: LoaderWorkSubmitPayload) => void;
}

type SourceMode = 'operation' | 'free';

const TYPE_LABEL: Record<string, string> = {
  in: 'Приход',
  sale: 'Продажа',
  debt: 'Долг',
};

export function LoaderWorkForm({
  loaders,
  products,
  operations,
  unit,
  operatorName,
  onSubmit,
}: LoaderWorkFormProps) {
  const formId = useId();
  const linkableOps = useMemo(
    () =>
      operations.filter(
        (o) => o.type === 'in' || o.type === 'sale',
      ),
    [operations],
  );

  const [source, setSource] = useState<SourceMode>('operation');
  const [operationId, setOperationId] = useState(linkableOps[0]?.id ?? '');
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [selected, setSelected] = useState<string[]>(
    () => loaders.slice(0, 1).map((l) => l.id),
  );
  const [volumeMode, setVolumeMode] = useState<LoaderVolumeMode>('split');
  const [totalQty, setTotalQty] = useState('');
  const [individualQty, setIndividualQty] = useState<Record<string, string>>(
    {},
  );
  const [error, setError] = useState<string | null>(null);

  const linkedOp = linkableOps.find((o) => o.id === operationId);

  useEffect(() => {
    if (source !== 'operation' || !linkedOp) return;
    setProductId(linkedOp.productId);
    // Prefill volume in the active display unit via product piecesPerTon.
    const product = products.find((p) => p.id === linkedOp.productId);
    if (!product) {
      setTotalQty(String(linkedOp.quantity));
      return;
    }
    if (linkedOp.unit === unit) {
      setTotalQty(String(linkedOp.quantity));
    } else {
      setTotalQty(
        String(
          convertQuantity(
            linkedOp.quantity,
            linkedOp.unit,
            unit,
            product.piecesPerTon,
          ),
        ),
      );
    }
  }, [source, linkedOp, unit, products]);

  // Keep selection valid if loaders list changes.
  useEffect(() => {
    setSelected((prev) => {
      const next = prev.filter((id) => loaders.some((l) => l.id === id));
      return next.length > 0 ? next : loaders.slice(0, 1).map((l) => l.id);
    });
  }, [loaders]);

  const product =
    products.find((p) => p.id === productId) ??
    products.find((p) => p.id === linkedOp?.productId) ??
    products[0];

  const shares = useMemo(() => {
    if (selected.length === 0) return [];
    if (volumeMode === 'split') {
      const total = Number(totalQty);
      if (!Number.isFinite(total) || total <= 0) {
        return selected.map((loaderId) => ({ loaderId, quantity: 0 }));
      }
      return splitVolume(total, selected, unit);
    }
    return selected.map((loaderId) => ({
      loaderId,
      quantity: Number(individualQty[loaderId] || 0) || 0,
    }));
  }, [selected, volumeMode, totalQty, individualQty, unit]);

  const preview = useMemo(
    () => previewEarnings(loaders, shares, unit),
    [loaders, shares, unit],
  );

  const previewTotal = preview.reduce((s, p) => s + p.earnings, 0);
  const unitLabel = unit === 'ton' ? 'т' : 'шт.';

  function toggleLoader(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!product) {
      setError('Выберите продукт');
      return;
    }
    if (selected.length === 0) {
      setError('Выберите хотя бы одного грузчика');
      return;
    }
    if (source === 'operation' && !linkedOp) {
      setError('Выберите операцию прихода или продажи');
      return;
    }

    const validShares = shares.filter((s) => s.quantity > 0);
    if (validShares.length === 0) {
      setError('Укажите объём больше нуля');
      return;
    }

    try {
      const assignments = buildAssignments(loaders, validShares, unit);
      const job = createLoaderWorkJob({
        id: `lj-${Date.now().toString(36)}`,
        operationId: source === 'operation' ? linkedOp!.id : null,
        productId: product.id,
        unit,
        volumeMode,
        assignments,
        piecesPerTon: product.piecesPerTon,
        createdAt: new Date().toISOString(),
        operatorName,
      });
      onSubmit({ job });
      setTotalQty('');
      setIndividualQty({});
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить');
    }
  }

  return (
    <form className="loader-form" onSubmit={handleSubmit} noValidate>
      <div className="loader-form__header">
        <h2 className="loader-form__title">Сдельная работа</h2>
        <p className="loader-form__subtitle">
          Грузчики · ставка · авто-расчёт
        </p>
      </div>

      <div className="loader-form__source" role="radiogroup" aria-label="Источник объёма">
        <label
          className={
            source === 'operation'
              ? 'loader-form__chip loader-form__chip--active'
              : 'loader-form__chip'
          }
        >
          <input
            type="radio"
            name={`${formId}-source`}
            checked={source === 'operation'}
            onChange={() => setSource('operation')}
          />
          К операции
        </label>
        <label
          className={
            source === 'free'
              ? 'loader-form__chip loader-form__chip--active'
              : 'loader-form__chip'
          }
        >
          <input
            type="radio"
            name={`${formId}-source`}
            checked={source === 'free'}
            onChange={() => setSource('free')}
          />
          Свободный ввод
        </label>
      </div>

      {source === 'operation' ? (
        <label className="loader-form__field">
          <span className="loader-form__label">Операция (приход / продажа)</span>
          <select
            value={operationId}
            onChange={(e) => setOperationId(e.target.value)}
          >
            {linkableOps.length === 0 && (
              <option value="">Нет подходящих операций</option>
            )}
            {linkableOps.map((op) => {
              const pname =
                products.find((p) => p.id === op.productId)?.name ?? op.productId;
              const u = op.unit === 'ton' ? 'т' : 'шт.';
              return (
                <option key={op.id} value={op.id}>
                  {TYPE_LABEL[op.type]} · {pname} · {op.quantity} {u} ·{' '}
                  {op.counterparty}
                </option>
              );
            })}
          </select>
        </label>
      ) : (
        <label className="loader-form__field">
          <span className="loader-form__label">Продукт</span>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <fieldset className="loader-form__fieldset">
        <legend className="loader-form__label">Грузчики</legend>
        <div className="loader-form__loaders">
          {loaders.map((loader) => {
            const active = selected.includes(loader.id);
            const rate =
              unit === 'ton' ? loader.ratePerTon : loader.ratePerPcs;
            return (
              <label
                key={loader.id}
                className={
                  active
                    ? 'loader-form__loader loader-form__loader--active'
                    : 'loader-form__loader'
                }
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleLoader(loader.id)}
                />
                <span className="loader-form__loader-name">{loader.name}</span>
                <span className="loader-form__loader-rate">
                  {rate.toLocaleString('ru-RU')} / {unitLabel}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="loader-form__source" role="radiogroup" aria-label="Режим объёма">
        <label
          className={
            volumeMode === 'split'
              ? 'loader-form__chip loader-form__chip--active'
              : 'loader-form__chip'
          }
        >
          <input
            type="radio"
            name={`${formId}-vol`}
            checked={volumeMode === 'split'}
            onChange={() => setVolumeMode('split')}
          />
          Делить объём
        </label>
        <label
          className={
            volumeMode === 'individual'
              ? 'loader-form__chip loader-form__chip--active'
              : 'loader-form__chip'
          }
        >
          <input
            type="radio"
            name={`${formId}-vol`}
            checked={volumeMode === 'individual'}
            onChange={() => setVolumeMode('individual')}
          />
          По каждому
        </label>
      </div>

      {volumeMode === 'split' ? (
        <label className="loader-form__field">
          <span className="loader-form__label">
            Объём работы ({unitLabel})
          </span>
          <input
            type="number"
            inputMode="decimal"
            min={unit === 'pcs' ? 1 : 0.001}
            step={unit === 'pcs' ? 1 : 'any'}
            value={totalQty}
            onChange={(e) => setTotalQty(e.target.value)}
            placeholder={unit === 'ton' ? '0.000' : '0'}
          />
        </label>
      ) : (
        <div className="loader-form__indiv">
          {selected.map((id) => {
            const loader = loaders.find((l) => l.id === id);
            if (!loader) return null;
            return (
              <label key={id} className="loader-form__field">
                <span className="loader-form__label">
                  {loader.name} ({unitLabel})
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={unit === 'pcs' ? 1 : 0.001}
                  step={unit === 'pcs' ? 1 : 'any'}
                  value={individualQty[id] ?? ''}
                  onChange={(e) =>
                    setIndividualQty((prev) => ({
                      ...prev,
                      [id]: e.target.value,
                    }))
                  }
                  placeholder="0"
                />
              </label>
            );
          })}
        </div>
      )}

      <div className="loader-form__live" aria-live="polite">
        <p className="loader-form__live-title">Начисление</p>
        {preview.every((p) => p.quantity <= 0) ? (
          <p className="loader-form__live-empty">Введите объём — сумма появится сразу</p>
        ) : (
          <ul className="loader-form__live-list">
            {preview
              .filter((p) => p.quantity > 0)
              .map((p) => {
                const name =
                  loaders.find((l) => l.id === p.loaderId)?.name ?? p.loaderId;
                return (
                  <li key={p.loaderId}>
                    <span>{name}</span>
                    <span className="loader-form__live-nums">
                      {p.quantity.toLocaleString('ru-RU')} {unitLabel}
                      {' · '}
                      {p.earnings.toLocaleString('ru-RU', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </li>
                );
              })}
          </ul>
        )}
        <p className="loader-form__live-total">
          Итого:{' '}
          <strong>
            {previewTotal.toLocaleString('ru-RU', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </strong>
        </p>
      </div>

      {error && (
        <p className="loader-form__error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="loader-form__submit">
        Записать смену
      </button>
    </form>
  );
}
