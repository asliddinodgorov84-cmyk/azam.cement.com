import type { Unit } from '../types/operation';

/**
 * Convert whole tons to pieces using integer piece math.
 * Fractional tons are rounded to the nearest whole piece via integer scaling
 * to avoid float drift (e.g. 1.5 t × 40 = 60 pcs exactly).
 */
export function tonsToPcs(tons: number, piecesPerTon: number): number {
  if (!Number.isFinite(tons) || !Number.isFinite(piecesPerTon) || piecesPerTon <= 0) {
    throw new RangeError('tons and piecesPerTon must be finite; piecesPerTon > 0');
  }
  // Scale to thousandths of a ton, then divide — keeps math in integers.
  const milliTons = Math.round(tons * 1000);
  return Math.round((milliTons * piecesPerTon) / 1000);
}

/**
 * Convert pieces to tons as a rational quantity (pcs / piecesPerTon).
 * Returns a number with at most 6 decimal places to keep display stable.
 */
export function pcsToTons(pcs: number, piecesPerTon: number): number {
  if (!Number.isFinite(pcs) || !Number.isFinite(piecesPerTon) || piecesPerTon <= 0) {
    throw new RangeError('pcs and piecesPerTon must be finite; piecesPerTon > 0');
  }
  const wholePcs = Math.round(pcs);
  // Integer division first, then remainder as exact fraction.
  const wholeTons = Math.trunc(wholePcs / piecesPerTon);
  const remainderPcs = wholePcs % piecesPerTon;
  const fractional = remainderPcs / piecesPerTon;
  return Number((wholeTons + fractional).toFixed(6));
}

/** Convert a quantity expressed in `from` into `to` using piecesPerTon. */
export function convertQuantity(
  quantity: number,
  from: Unit,
  to: Unit,
  piecesPerTon: number,
): number {
  if (from === to) {
    return from === 'pcs' ? Math.round(quantity) : quantity;
  }
  if (from === 'ton' && to === 'pcs') {
    return tonsToPcs(quantity, piecesPerTon);
  }
  return pcsToTons(quantity, piecesPerTon);
}
