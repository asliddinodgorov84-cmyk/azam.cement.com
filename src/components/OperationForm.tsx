import { useId, useState, type FormEvent } from 'react';
import type { Product } from '../types/product';
import type { OperationType, Unit } from '../types/operation';
import {
  catalogAmount,
  equivalentHint,
  hasEnoughStock,
} from '../lib/stock';
import type { OperationSubmitPayload } from '../lib/operations';

export type { OperationSubmitPayload };

interface OperationFormProps {
  products: Product[];
  unit: Unit;
  counterparties: string[];
  operatorName: string;
  onSubmit: (payload: OperationSubmitPayload) => void;
}

const TYPE_OPTIONS: { value: OperationType; label: string }[] = [
  { value: 'in', label: 'Приход' },
  { value: 'sale', label: 'Продажа' },
  { value: 'debt', label: 'Продажа в долг' },
];

export function OperationForm({
  products,
  unit,
  counterparties,
  operatorName,
  onSubmit,
}: OperationFormProps) {
  const formId = useId();
  const [type, setType] = useState<OperationType>('sale');
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [counterparty, setCounterparty] = useState(counterparties[0] ?? '');
  const [quantity, setQuantity] = useState('');
  const [manualAmount, setManualAmount] = useState<string | null>(null);
  const [returnDate, setReturnDate] = useState('');
  const [returnTime, setReturnTime] = useState('18:00');
  const [error, setError] = useState<string | null>(null);
  const [unitGate, setUnitGate] = useState(unit);

  // Reset catalog amount when global unit switch flips.
  if (unit !== unitGate) {
    setUnitGate(unit);
    setManualAmount(null);
  }

  const product = products.find((p) => p.id === productId) ?? products[0];
  const qtyNum = Number(quantity);
  const catalog =
    product && Number.isFinite(qtyNum) && qtyNum > 0
      ? String(catalogAmount(product, qtyNum, unit))
      : '';
  const amount = manualAmount ?? catalog;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!product) {
      setError('Выберите продукт');
      return;
    }

    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError('Укажите количество больше нуля');
      return;
    }

    const trimmedParty = counterparty.trim();
    if (!trimmedParty) {
      setError('Укажите контрагента');
      return;
    }

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError('Сумма должна быть числом ≥ 0');
      return;
    }

    if (type !== 'in' && !hasEnoughStock(product, qtyNum, unit)) {
      setError('Недостаточно остатка на складе');
      return;
    }

    let debtDueAt: string | undefined;
    if (type === 'debt') {
      if (!returnDate || !returnTime) {
        setError('Для долга укажите дату и время возврата');
        return;
      }
      debtDueAt = `${returnDate}T${returnTime}:00+05:00`;
    }

    onSubmit({
      type,
      productId: product.id,
      counterparty: trimmedParty,
      unit,
      quantity: unit === 'pcs' ? Math.round(qtyNum) : qtyNum,
      amount: Number(parsedAmount.toFixed(2)),
      debtDueAt,
    });

    setQuantity('');
    setManualAmount(null);
    setReturnDate('');
    setReturnTime('18:00');
    setError(null);
  }

  const hint =
    product && Number.isFinite(qtyNum) && qtyNum > 0
      ? equivalentHint(qtyNum, unit, product.piecesPerTon)
      : product
        ? equivalentHint(0, unit, product.piecesPerTon)
        : '';

  const unitLabel = unit === 'ton' ? 'т' : 'шт.';

  return (
    <form className="op-form" onSubmit={handleSubmit} noValidate>
      <div className="op-form__header">
        <h2 className="op-form__title">Операция</h2>
        <p className="op-form__subtitle">Оператор: {operatorName}</p>
      </div>

      <fieldset className="op-form__fieldset">
        <legend className="op-form__legend">Тип</legend>
        <div className="op-form__type-row" role="radiogroup" aria-label="Тип операции">
          {TYPE_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={
                type === opt.value
                  ? 'op-form__type op-form__type--active'
                  : 'op-form__type'
              }
            >
              <input
                type="radio"
                name={`${formId}-type`}
                value={opt.value}
                checked={type === opt.value}
                onChange={() => setType(opt.value)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="op-form__grid">
        <label className="op-form__field">
          <span className="op-form__label">Продукт</span>
          <select
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setManualAmount(null);
            }}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="op-form__field">
          <span className="op-form__label">Контрагент</span>
          <input
            list={`${formId}-parties`}
            value={counterparty}
            onChange={(e) => setCounterparty(e.target.value)}
            placeholder="Название или ФИО"
            autoComplete="off"
          />
          <datalist id={`${formId}-parties`}>
            {counterparties.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>

        <label className="op-form__field">
          <span className="op-form__label">Количество ({unitLabel})</span>
          <input
            type="number"
            inputMode="decimal"
            min={unit === 'pcs' ? 1 : 0.001}
            step={unit === 'pcs' ? 1 : 'any'}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder={unit === 'ton' ? '0.000' : '0'}
          />
          <span className="op-form__hint">{hint}</span>
        </label>

        <label className="op-form__field">
          <span className="op-form__label">Сумма</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setManualAmount(e.target.value)}
            placeholder="Авто из прайса"
          />
          <span className="op-form__hint">Можно изменить вручную</span>
        </label>
      </div>

      {type === 'debt' && (
        <div className="op-form__debt">
          <label className="op-form__field">
            <span className="op-form__label">Дата возврата</span>
            <input
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              required
            />
          </label>
          <label className="op-form__field">
            <span className="op-form__label">Время возврата</span>
            <input
              type="time"
              value={returnTime}
              onChange={(e) => setReturnTime(e.target.value)}
              required
              step={60}
            />
          </label>
        </div>
      )}

      {error && (
        <p className="op-form__error" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="op-form__submit"
        disabled={
          !quantity.trim() ||
          !counterparty.trim() ||
          (type === 'debt' && (!returnDate || !returnTime))
        }
      >
        Провести операцию
      </button>
    </form>
  );
}
