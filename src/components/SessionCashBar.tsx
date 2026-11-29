interface SessionCashBarProps {
  cashTotal: number;
  operationCount: number;
  loaderPayTotal: number;
}

function money(value: number): string {
  return value.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function SessionCashBar({
  cashTotal,
  operationCount,
  loaderPayTotal,
}: SessionCashBarProps) {
  return (
    <section className="cash-bar" aria-label="Итоги сессии">
      <div className="cash-bar__item">
        <span className="cash-bar__label">Касса сессии</span>
        <span
          className={
            cashTotal >= 0
              ? 'cash-bar__value'
              : 'cash-bar__value cash-bar__value--neg'
          }
        >
          {money(cashTotal)}
        </span>
      </div>
      <div className="cash-bar__item">
        <span className="cash-bar__label">Операций</span>
        <span className="cash-bar__value cash-bar__value--muted">
          {operationCount}
        </span>
      </div>
      <div className="cash-bar__item">
        <span className="cash-bar__label">Сдельные грузчикам</span>
        <span className="cash-bar__value cash-bar__value--muted">
          {money(loaderPayTotal)}
        </span>
      </div>
    </section>
  );
}
