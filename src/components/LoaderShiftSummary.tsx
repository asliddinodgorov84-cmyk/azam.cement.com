import { useMemo } from 'react';
import type { Loader } from '../types/loader';
import type { LoaderWorkJob } from '../types/loader-job';
import { summarizeLoaderShift } from '../lib/loader-jobs';

interface LoaderShiftSummaryProps {
  loaders: Loader[];
  jobs: LoaderWorkJob[];
}

function formatMoney(value: number): string {
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function LoaderShiftSummary({
  loaders,
  jobs,
}: LoaderShiftSummaryProps) {
  const rows = useMemo(
    () => summarizeLoaderShift(loaders, jobs),
    [loaders, jobs],
  );

  const grand = rows.reduce((s, r) => s + r.earnings, 0);
  const hasWork = rows.some((r) => r.tons > 0 || r.pcs > 0);

  return (
    <section className="shift-summary" aria-label="Итоги смены грузчиков">
      <div className="shift-summary__head">
        <h2 className="shift-summary__title">Смена · грузчики</h2>
        <p className="shift-summary__meta">
          {jobs.length === 0
            ? 'Пока пусто'
            : `${jobs.length} запис.`}
        </p>
      </div>

      {!hasWork ? (
        <p className="shift-summary__empty">
          Запишите работу — здесь появятся тонны, штуки и начисление.
        </p>
      ) : (
        <table className="shift-summary__table">
          <thead>
            <tr>
              <th scope="col">Грузчик</th>
              <th scope="col">т</th>
              <th scope="col">шт.</th>
              <th scope="col">Сумма</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.loaderId}>
                <td>{row.name}</td>
                <td className="shift-summary__num">
                  {row.tons.toLocaleString('ru-RU', {
                    maximumFractionDigits: 3,
                  })}
                </td>
                <td className="shift-summary__num">
                  {row.pcs.toLocaleString('ru-RU')}
                </td>
                <td className="shift-summary__num">
                  {formatMoney(row.earnings)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>Всего к выплате</td>
              <td className="shift-summary__num">
                {formatMoney(grand)}
              </td>
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  );
}
