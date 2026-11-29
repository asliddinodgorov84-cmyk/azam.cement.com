import { useMemo, useState } from 'react';
import type { Operation, OperationType, Unit } from '../types/operation';
import type { Product } from '../types/product';
import {
  debtUrgency,
  filterOperations,
  type HistoryRange,
  type HistoryTypeFilter,
} from '../lib/history-filters';
import type { CorrectionFields } from '../lib/corrections';
import { convertQuantity } from '../utils/units';
import { CorrectionModal } from './CorrectionModal';
import { AuditLogPanel } from './AuditLogPanel';

interface OperationsHistoryProps {
  operations: Operation[];
  products: Product[];
  unit: Unit;
  onCorrect: (operationId: string, fields: CorrectionFields, reason: string) => void;
}

const TYPE_BADGE: Record<OperationType, string> = {
  in: 'Приход',
  sale: 'Продажа',
  debt: 'В долг',
};

const RANGE_OPTS: { value: HistoryRange; label: string }[] = [
  { value: 'today', label: 'Сегодня' },
  { value: 'week', label: 'Неделя' },
  { value: 'all', label: 'Все' },
];

const TYPE_OPTS: { value: HistoryTypeFilter; label: string }[] = [
  { value: 'all', label: 'Все типы' },
  { value: 'in', label: 'Приход' },
  { value: 'sale', label: 'Продажа' },
  { value: 'debt', label: 'В долг' },
];

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dushanbe',
  });
}

function formatDue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dushanbe',
  });
}

function qtyCells(
  op: Operation,
  product: Product | undefined,
  displayUnit: Unit,
): { primary: string; secondary: string } {
  const ppt = product?.piecesPerTon ?? 20;
  const primaryQty =
    op.unit === displayUnit
      ? op.quantity
      : convertQuantity(op.quantity, op.unit, displayUnit, ppt);
  const other: Unit = displayUnit === 'ton' ? 'pcs' : 'ton';
  const secondaryQty =
    op.unit === other
      ? op.quantity
      : convertQuantity(op.quantity, op.unit, other, ppt);

  const primaryLabel = displayUnit === 'ton' ? 'т' : 'шт.';
  const secondaryLabel = other === 'ton' ? 'т' : 'шт.';

  return {
    primary: `${(displayUnit === 'pcs' ? Math.round(primaryQty) : primaryQty).toLocaleString('ru-RU', { maximumFractionDigits: 3 })} ${primaryLabel}`,
    secondary: `≈ ${(other === 'pcs' ? Math.round(secondaryQty) : secondaryQty).toLocaleString('ru-RU', { maximumFractionDigits: 3 })} ${secondaryLabel}`,
  };
}

export function OperationsHistory({
  operations,
  products,
  unit,
  onCorrect,
}: OperationsHistoryProps) {
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<HistoryRange>('all');
  const [typeFilter, setTypeFilter] = useState<HistoryTypeFilter>('all');
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const [auditId, setAuditId] = useState<string | null>(null);

  const rows = useMemo(
    () => filterOperations(operations, products, { search, range, type: typeFilter }),
    [operations, products, search, range, typeFilter],
  );

  const correcting = operations.find((o) => o.id === correctingId) ?? null;
  const auditing = operations.find((o) => o.id === auditId) ?? null;
  const nameById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  return (
    <section className="history" aria-label="История операций">
      <div className="history__head">
        <div>
          <h2 className="history__title">История операций</h2>
          <p className="history__sub">
            Без удаления — только корректировки с причиной
          </p>
        </div>
      </div>

      <div className="history__toolbar">
        <label className="history__search">
          <span className="visually-hidden">Поиск</span>
          <input
            type="search"
            placeholder="Контрагент или продукт…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="history__filters" role="group" aria-label="Период">
          {RANGE_OPTS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={
                range === opt.value
                  ? 'history__chip history__chip--active'
                  : 'history__chip'
              }
              onClick={() => setRange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="history__filters" role="group" aria-label="Тип">
          {TYPE_OPTS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={
                typeFilter === opt.value
                  ? 'history__chip history__chip--active'
                  : 'history__chip'
              }
              onClick={() => setTypeFilter(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="history__scroll">
        <table className="history__table">
          <thead>
            <tr>
              <th scope="col">Дата</th>
              <th scope="col">Тип</th>
              <th scope="col">Контрагент</th>
              <th scope="col">Продукт</th>
              <th scope="col">Кол-во</th>
              <th scope="col">Сумма</th>
              <th scope="col">Срок долга</th>
              <th scope="col">Оператор</th>
              <th scope="col"> </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="history__empty">
                  Нет операций по фильтру
                </td>
              </tr>
            ) : (
              rows.map((op) => {
                const product = nameById.get(op.productId);
                const qty = qtyCells(op, product, unit);
                const urgency =
                  op.type === 'debt' ? debtUrgency(op.debtDueAt) : 'none';
                return (
                  <tr
                    key={op.id}
                    className="history__row"
                    onClick={() => setAuditId(op.id)}
                  >
                    <td>
                      <time dateTime={op.createdAt}>
                        {formatWhen(op.createdAt)}
                      </time>
                      {op.status === 'corrected' && (
                        <span className="history__corrected">Скорректировано</span>
                      )}
                    </td>
                    <td>
                      <span className={`history__badge history__badge--${op.type}`}>
                        {TYPE_BADGE[op.type]}
                      </span>
                    </td>
                    <td>{op.counterparty}</td>
                    <td>{product?.name ?? op.productId}</td>
                    <td className="history__num">
                      <span>{qty.primary}</span>
                      <span className="history__qty-alt">{qty.secondary}</span>
                    </td>
                    <td className="history__num">
                      {op.amount.toLocaleString('ru-RU', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td>
                      {op.type === 'debt' ? (
                        <span
                          className={
                            urgency === 'overdue'
                              ? 'history__due history__due--overdue'
                              : urgency === 'soon'
                                ? 'history__due history__due--soon'
                                : 'history__due'
                          }
                        >
                          {formatDue(op.debtDueAt)}
                        </span>
                      ) : (
                        <span className="history__muted">—</span>
                      )}
                    </td>
                    <td>{op.operatorName}</td>
                    <td className="history__actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="history__icon-btn"
                        title="Журнал аудита"
                        aria-label="Журнал аудита"
                        onClick={() => setAuditId(op.id)}
                      >
                        ◉
                      </button>
                      <button
                        type="button"
                        className="history__correct-btn"
                        onClick={() => setCorrectingId(op.id)}
                      >
                        Оформить корректировку
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {auditing && (
        <AuditLogPanel
          operation={auditing}
          products={products}
          onClose={() => setAuditId(null)}
          onCorrect={() => {
            setCorrectingId(auditing.id);
            setAuditId(null);
          }}
        />
      )}

      {correcting && (
        <CorrectionModal
          operation={correcting}
          products={products}
          displayUnit={unit}
          onClose={() => setCorrectingId(null)}
          onSave={(fields, reason) => {
            onCorrect(correcting.id, fields, reason);
            setCorrectingId(null);
          }}
        />
      )}
    </section>
  );
}
