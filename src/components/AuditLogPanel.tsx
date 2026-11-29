import { useEffect } from 'react';
import type {
  CorrectionPreviousValues,
  Operation,
  OperationType,
  Unit,
} from '../types/operation';
import type { Product } from '../types/product';

interface AuditLogPanelProps {
  operation: Operation;
  products: Product[];
  onClose: () => void;
  onCorrect: () => void;
}

const TYPE_LABEL: Record<OperationType, string> = {
  in: 'Приход',
  sale: 'Продажа',
  debt: 'В долг',
};

function unitLabel(unit: Unit): string {
  return unit === 'ton' ? 'т' : 'шт.';
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dushanbe',
  });
}

function productName(products: Product[], id: string): string {
  return products.find((p) => p.id === id)?.name ?? id;
}

function currentAsSnapshot(op: Operation): CorrectionPreviousValues {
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

function formatSnap(
  snap: CorrectionPreviousValues,
  products: Product[],
): string {
  return [
    TYPE_LABEL[snap.type],
    productName(products, snap.productId),
    `${snap.quantity.toLocaleString('ru-RU')} ${unitLabel(snap.unit)}`,
    snap.amount.toLocaleString('ru-RU'),
    snap.counterparty,
  ].join(' · ');
}

export function AuditLogPanel({
  operation,
  products,
  onClose,
  onCorrect,
}: AuditLogPanelProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const chrono = operation.corrections;
  const current = currentAsSnapshot(operation);

  const rows = [...chrono]
    .map((entry, i) => {
      const became =
        i + 1 < chrono.length ? chrono[i + 1].previous : current;
      return { entry, was: entry.previous, became };
    })
    .reverse();

  return (
    <div className="modal" role="presentation" onClick={onClose}>
      <div
        className="modal__panel modal__panel--audit"
        role="dialog"
        aria-modal="true"
        aria-label="Журнал аудита"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal__head">
          <h2 className="modal__title">Журнал аудита</h2>
          <p className="modal__sub">
            {TYPE_LABEL[operation.type]} · {operation.counterparty} ·{' '}
            {productName(products, operation.productId)}
          </p>
        </header>

        <div className="audit">
          <div className="audit__now">
            <p className="audit__now-label">Сейчас</p>
            <p>{formatSnap(current, products)}</p>
            <p className="audit__status">
              {operation.status === 'corrected'
                ? 'Статус: Скорректировано'
                : 'Статус: Активна'}
            </p>
          </div>

          {rows.length === 0 ? (
            <p className="audit__empty">Корректировок ещё не было.</p>
          ) : (
            <ul className="audit__list">
              {rows.map(({ entry, was, became }, idx) => (
                <li key={`${entry.timestamp}-${idx}`} className="audit__item">
                  <div className="audit__meta">
                    <span>{entry.operator}</span>
                    <time dateTime={entry.timestamp}>
                      {formatWhen(entry.timestamp)}
                    </time>
                  </div>
                  <p className="audit__reason">{entry.reason}</p>
                  <p className="audit__was">
                    <span>Было</span>
                    {formatSnap(was, products)}
                  </p>
                  <p className="audit__became">
                    <span>Стало</span>
                    {formatSnap(became, products)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="modal__actions">
          <button type="button" className="modal__btn-ghost" onClick={onClose}>
            Закрыть
          </button>
          <button
            type="button"
            className="modal__btn-primary"
            onClick={onCorrect}
          >
            Оформить корректировку
          </button>
        </div>
      </div>
    </div>
  );
}
