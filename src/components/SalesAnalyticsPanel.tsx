import { useEffect, useMemo, useState } from 'react';
import type { Operation } from '../types/operation';
import {
  computeSalesAnalytics,
  fetchSalesAnalytics,
  type SalesAnalytics,
} from '../services/analytics';

interface SalesAnalyticsPanelProps {
  operations: Operation[];
  defaultOpen?: boolean;
}

function money(n: number): string {
  return n.toLocaleString('ru-RU', { maximumFractionDigits: 0 });
}

function moneyDec(n: number): string {
  return n.toLocaleString('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

const TREND_ARROW: Record<SalesAnalytics['trendDirection'], string> = {
  up: '↑',
  down: '↓',
  flat: '→',
};

export function SalesAnalyticsPanel({
  operations,
  defaultOpen = true,
}: SalesAnalyticsPanelProps) {
  const [open, setOpen] = useState(defaultOpen);

  const data = useMemo(
    () => computeSalesAnalytics(operations),
    [operations],
  );

  useEffect(() => {
    void fetchSalesAnalytics(operations);
  }, [operations]);

  const maxTrend = Math.max(1, ...data.trend.map((t) => t.amount));

  return (
    <>
      <button
        type="button"
        className="sales-fab"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        Продажи
      </button>

      {open && (
        <div className="sales-glance" role="presentation">
          <div className="sales-glance__orb sales-glance__orb--a" aria-hidden />
          <div className="sales-glance__orb sales-glance__orb--b" aria-hidden />
          <div className="sales-glance__orb sales-glance__orb--c" aria-hidden />

          <button
            type="button"
            className="sales-glance__backdrop"
            aria-label="Закрыть"
            onClick={() => setOpen(false)}
          />

          <aside
            className="sales-glance__panel"
            role="dialog"
            aria-modal="true"
            aria-label="Продажи"
          >
            <header className="sales-glance__head">
              <p className="sales-glance__eyebrow">Продажи</p>
              <button
                type="button"
                className="sales-glance__close"
                onClick={() => setOpen(false)}
              >
                ✕
              </button>
            </header>

            <div className="sales-glance__hero">
              <p className="sales-glance__label">Выручка</p>
              <p className="sales-glance__mega">{money(data.revenueTotal)}</p>
              <p
                className={`sales-glance__trend sales-glance__trend--${data.trendDirection}`}
              >
                {TREND_ARROW[data.trendDirection]} 7 дней
              </p>
            </div>

            <div className="sales-glance__grid">
              <div className="sales-glance__stat sales-glance__stat--1">
                <p className="sales-glance__label">Продажи</p>
                <p className="sales-glance__num">{money(data.saleTotal)}</p>
                <p className="sales-glance__meta">{data.saleCount}</p>
              </div>
              <div className="sales-glance__stat sales-glance__stat--2">
                <p className="sales-glance__label">Долг</p>
                <p className="sales-glance__num">
                  {money(data.debtOutstanding)}
                </p>
                <p className="sales-glance__meta">{data.debtCount}</p>
              </div>
              <div className="sales-glance__stat sales-glance__stat--3">
                <p className="sales-glance__label">Сегодня</p>
                <p className="sales-glance__num">{money(data.todayRevenue)}</p>
              </div>
              <div className="sales-glance__stat sales-glance__stat--4">
                <p className="sales-glance__label">Просроч.</p>
                <p className="sales-glance__num sales-glance__num--warn">
                  {money(data.debtOverdue)}
                </p>
              </div>
            </div>

            <div className="sales-glance__bars" aria-hidden="true">
              {data.trend.map((t, i) => (
                <div key={t.date} className="sales-glance__bar-wrap">
                  <div
                    className="sales-glance__bar"
                    style={{
                      ['--h' as string]: `${Math.max(8, (t.amount / maxTrend) * 100)}%`,
                      ['--i' as string]: String(i),
                    }}
                  />
                </div>
              ))}
            </div>

            <p className="sales-glance__avg">
              Средний чек <strong>{moneyDec(data.avgTicket)}</strong>
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
