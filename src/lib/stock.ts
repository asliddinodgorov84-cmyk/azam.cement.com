import type { Product } from '../types/product';
import type { OperationType, Unit } from '../types/operation';
import { convertQuantity, tonsToPcs, pcsToTons } from '../utils/units';

/** Available stock for a product in the requested unit. */
export function stockInUnit(product: Product, unit: Unit): number {
  return unit === 'ton' ? product.stockTons : product.stockPcs;
}

/** Whether sale/debt quantity fits current stock. */
export function hasEnoughStock(
  product: Product,
  quantity: number,
  unit: Unit,
): boolean {
  if (!Number.isFinite(quantity) || quantity <= 0) return false;
  return stockInUnit(product, unit) >= quantity;
}

/**
 * Apply an operation to product stock in memory.
 * Keeps stockTons and stockPcs consistent via piecesPerTon.
 */
export function applyStockDelta(
  product: Product,
  type: OperationType,
  quantity: number,
  unit: Unit,
): Product {
  const signed =
    type === 'in'
      ? quantity
      : -quantity;

  let nextTons = product.stockTons;
  let nextPcs = product.stockPcs;

  if (unit === 'ton') {
    nextTons = Number((product.stockTons + signed).toFixed(6));
    nextPcs = tonsToPcs(nextTons, product.piecesPerTon);
  } else {
    nextPcs = Math.round(product.stockPcs + signed);
    nextTons = pcsToTons(nextPcs, product.piecesPerTon);
  }

  return {
    ...product,
    stockTons: nextTons,
    stockPcs: nextPcs,
  };
}

/** Auto amount from catalog price for the selected unit. */
export function catalogAmount(
  product: Product,
  quantity: number,
  unit: Unit,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  const price = unit === 'ton' ? product.pricePerTon : product.pricePerPcs;
  const qty = unit === 'pcs' ? Math.round(quantity) : quantity;
  return Number((price * qty).toFixed(2));
}

/** Human-readable equivalent in the other unit. */
export function equivalentHint(
  quantity: number,
  unit: Unit,
  piecesPerTon: number,
): string {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return unit === 'ton' ? '≈ 0 шт.' : '≈ 0 т';
  }
  const other: Unit = unit === 'ton' ? 'pcs' : 'ton';
  const converted = convertQuantity(quantity, unit, other, piecesPerTon);
  if (other === 'pcs') {
    return `≈ ${converted.toLocaleString('ru-RU')} шт.`;
  }
  return `≈ ${converted.toLocaleString('ru-RU', { maximumFractionDigits: 6 })} т`;
}
