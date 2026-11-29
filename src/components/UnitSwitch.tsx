import type { Unit } from '../types/operation';

interface UnitSwitchProps {
  value: Unit;
  onChange: (unit: Unit) => void;
}

const OPTIONS: { value: Unit; label: string }[] = [
  { value: 'ton', label: 'Тонны' },
  { value: 'pcs', label: 'Штуки' },
];

export function UnitSwitch({ value, onChange }: UnitSwitchProps) {
  return (
    <div className="unit-switch" role="group" aria-label="Единица измерения">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={
            value === opt.value
              ? 'unit-switch__btn unit-switch__btn--active'
              : 'unit-switch__btn'
          }
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
