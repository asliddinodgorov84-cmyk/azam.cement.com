import type { Loader } from '../types/loader';
import type { Unit } from '../types/operation';
import { convertQuantity } from './units';

export interface LoaderPayLine {
  loaderId: string;
  quantity: number;
  unit: Unit;
  /** Optional pieces-per-ton when converting mixed units for a shift total. */
  piecesPerTon?: number;
}

/**
 * Earnings for one loader handling `quantity` in the given unit.
 * Uses the loader's rate for that unit directly (no conversion).
 */
export function calculateLoaderEarnings(
  loader: Loader,
  quantity: number,
  unit: Unit,
): number {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new RangeError('quantity must be a non-negative finite number');
  }
  const rate = unit === 'ton' ? loader.ratePerTon : loader.ratePerPcs;
  const qty = unit === 'pcs' ? Math.round(quantity) : quantity;
  return Number((rate * qty).toFixed(2));
}

/**
 * Sum earnings across several pay lines for one loader.
 * When a line's unit differs from `preferUnit`, quantity is converted
 * using that line's `piecesPerTon` (required for cross-unit lines).
 */
export function calculateShiftTotals(
  loader: Loader,
  lines: LoaderPayLine[],
  preferUnit: Unit = 'ton',
): { totalQuantity: number; unit: Unit; earnings: number } {
  let totalInPrefer = 0;

  for (const line of lines) {
    if (line.loaderId !== loader.id) continue;

    let qty = line.quantity;
    if (line.unit !== preferUnit) {
      if (line.piecesPerTon == null || line.piecesPerTon <= 0) {
        throw new RangeError(
          `piecesPerTon required to convert ${line.unit} → ${preferUnit}`,
        );
      }
      qty = convertQuantity(line.quantity, line.unit, preferUnit, line.piecesPerTon);
    } else if (preferUnit === 'pcs') {
      qty = Math.round(qty);
    }
    totalInPrefer += qty;
  }

  if (preferUnit === 'pcs') {
    totalInPrefer = Math.round(totalInPrefer);
  }

  return {
    totalQuantity: totalInPrefer,
    unit: preferUnit,
    earnings: calculateLoaderEarnings(loader, totalInPrefer, preferUnit),
  };
}
