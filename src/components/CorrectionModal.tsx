import { useEffect, useId, useState, type FormEvent } from 'react';
import type { Operation, OperationType, Unit } from '../types/operation';
import type { Product } from '../types/product';
import type { CorrectionFields } from '../lib/corrections';

interface CorrectionModalProps {
  operation: Operation;
  products: Product[];
  displayUnit: Unit;
  onClose: () => void;
  onSave: (fields: CorrectionFields, reason: string) => void;
}

const TYPE_OPTIONS: { value: OperationType; label: string }[] = [
  { value: 'in', label: 'Приход' },
  { value: 'sale', label: 'Продажа' },
  { value: 'debt', label: 'Продажа в долг' },
];

function splitDebtDue(iso: string | undefined): { date: string; time: string } {
  if (!iso) return { date: '', time: '18:00' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: '', time: '18:00' };
  // Asia/Dushanbe wall-clock via offset +05:00 format if present
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (m) return { date: m[1], time: m[2] };
  const date = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Dushanbe' });
  const time = d.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Dushanbe',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return { date, time };
}

export function CorrectionModal({
  operation,
  products,
  displayUnit,
  onClose,
  onSave,
}: CorrectionModalProps) {
  const formId = useId();
  const due = splitDebtDue(
    operation.type === 'debt' ? operation.debtDueAt : undefined,
  );

  const [type, setType] = useState<OperationType>(operation.type);
  const [counterparty, setCounterparty] = useState(operation.counterparty);
  const [productId, setProductId] = useState(operation.productId);
  const [unit, setUnit] = useState<Unit>(operation.unit);
  const [quantity, setQuantity] = useState(String(operation.quantity));
  const [amount, setAmount] = useState(String(operation.amount));
  const [returnDate, setReturnDate] = useState(due.date);
  const [returnTime, setReturnTime] = useState(due.time);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const qty = Number(quantity);
    const amt = Number(amount);
    if (!counterparty.trim()) {
      setError('Укажите контрагента');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Количество должно быть > 0');
      return;
    }
    if (!Number.isFinite(amt) || amt < 0) {
      setError('Сумма должна быть ≥ 0');
      return;
    }
    if (!reason.trim()) {
      setError('Причина корректировки обязательна');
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

    onSave(
      {
        type,
        counterparty: counterparty.trim(),
        productId,
        unit,
        quantity: unit === 'pcs' ? Math.round(qty) : qty,
        amount: Number(amt.toFixed(2)),
        debtDueAt,
      },
      reason.trim(),
    );
  }

  return (
    <div className="modal" role="presentation" onClick={onClose}>
      <div
        className="modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${formId}-title`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal__head">
          <h2 id={`${formId}-title`} className="modal__title">
            Оформить корректировку
          </h2>
          <p className="modal__sub">
            Без удаления и тихих правок — только журнал аудита.
          </p>
        </header>

        <form className="modal__form" onSubmit={handleSubmit} noValidate>
          <fieldset className="modal__fieldset">
            <legend className="modal__legend">Тип</legend>
            <div className="modal__type-row">
              {TYPE_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={
                    type === opt.value
                      ? 'modal__chip modal__chip--active'
                      : 'modal__chip'
                  }
                >
                  <input
                    type="radio"
                    name={`${formId}-type`}
                    checked={type === opt.value}
                    onChange={() => setType(opt.value)}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="modal__grid">
            <label className="modal__field">
              <span className="modal__label">Контрагент</span>
              <input
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
              />
            </label>
            <label className="modal__field">
              <span className="modal__label">Продукт</span>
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
            <label className="modal__field">
              <span className="modal__label">Единица</span>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as Unit)}
              >
                <option value="ton">Тонны</option>
                <option value="pcs">Штуки</option>
              </select>
            </label>
            <label className="modal__field">
              <span className="modal__label">
                Количество ({unit === 'ton' ? 'т' : 'шт.'})
              </span>
              <input
                type="number"
                min={unit === 'pcs' ? 1 : 0.001}
                step={unit === 'pcs' ? 1 : 'any'}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </label>
            <label className="modal__field">
              <span className="modal__label">Сумма</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          </div>

          {type === 'debt' && (
            <div className="modal__grid modal__grid--debt">
              <label className="modal__field">
                <span className="modal__label">Дата возврата</span>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                />
              </label>
              <label className="modal__field">
                <span className="modal__label">Время возврата</span>
                <input
                  type="time"
                  value={returnTime}
                  onChange={(e) => setReturnTime(e.target.value)}
                  step={60}
                />
              </label>
            </div>
          )}

          <label className="modal__field">
            <span className="modal__label">Причина (обязательно)</span>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Почему меняем запись…"
              required
            />
          </label>

          {error && (
            <p className="modal__error" role="alert">
              {error}
            </p>
          )}

          <div className="modal__actions">
            <button type="button" className="modal__btn-ghost" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="modal__btn-primary">
              Сохранить корректировку
            </button>
          </div>
          <p className="modal__hint">
            Единица экрана сейчас:{' '}
            {displayUnit === 'ton' ? 'тонны' : 'штуки'} — на запись не влияет.
          </p>
        </form>
      </div>
    </div>
  );
}
