import type { Operation, OperationType } from '../types/operation';
import type { Product } from '../types/product';

interface RecentOperationsProps {
  operations: Operation[];
  products: Product[];
  limit?: number;
}

const TYPE_LABEL: Record<OperationType, string> = {
  in: 'Приход',
  sale: 'Продажа',
  debt: 'Долг',
};

function formatWhen(iso: string): string {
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

export function RecentOperations({
  operations,
  products,
  limit = 8,
}: RecentOperationsProps) {
  const rows = [...operations]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);

  const nameById = new Map(products.map((p) => [p.id, p.name]));

  return (
    <section className="recent" aria-label="Недавние операции">
      <h2 className="recent__title">История сессии</h2>
      {rows.length === 0 ? (
        <p className="recent__empty">Пока нет операций</p>
      ) : (
        <ul className="recent__list">
          {rows.map((op) => {
            const unitLabel = op.unit === 'ton' ? 'т' : 'шт.';
            return (
              <li key={op.id} className="recent__item">
                <div className="recent__row">
                  <span
                    className={`recent__badge recent__badge--${op.type}`}
                  >
                    {TYPE_LABEL[op.type]}
                  </span>
                  <time className="recent__time" dateTime={op.createdAt}>
                    {formatWhen(op.createdAt)}
                  </time>
                </div>
                <p className="recent__main">
                  {nameById.get(op.productId) ?? op.productId}
                  {' · '}
                  {op.quantity.toLocaleString('ru-RU')} {unitLabel}
                  {' · '}
                  {op.amount.toLocaleString('ru-RU')}
                </p>
                <p className="recent__party">{op.counterparty}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
