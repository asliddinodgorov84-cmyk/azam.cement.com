import type { Product } from '../types/product';
import type { Unit } from '../types/operation';
import { stockInUnit } from '../lib/stock';
import { UnitSwitch } from './UnitSwitch';

interface StockStripProps {
  products: Product[];
  unit: Unit;
  onUnitChange: (unit: Unit) => void;
}

function formatStock(value: number, unit: Unit): string {
  if (unit === 'pcs') {
    return `${Math.round(value).toLocaleString('ru-RU')} шт.`;
  }
  return `${value.toLocaleString('ru-RU', { maximumFractionDigits: 3 })} т`;
}

export function StockStrip({ products, unit, onUnitChange }: StockStripProps) {
  return (
    <section className="stock-strip" aria-label="Остатки на складе">
      <div className="stock-strip__head">
        <h2 className="stock-strip__title">Склад</h2>
        <UnitSwitch value={unit} onChange={onUnitChange} />
      </div>
      <ul className="stock-strip__list">
        {products.map((product) => (
          <li key={product.id} className="stock-strip__item">
            <span className="stock-strip__name">{product.name}</span>
            <span className="stock-strip__qty">
              {formatStock(stockInUnit(product, unit), unit)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
