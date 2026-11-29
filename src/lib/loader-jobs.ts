import type { Loader } from '../types/loader';
import type {
  LoaderVolumeMode,
  LoaderWorkAssignment,
  LoaderWorkJob,
} from '../types/loader-job';
import type { Unit } from '../types/operation';
import {
  calculateLoaderEarnings,
  calculateShiftTotals,
  type LoaderPayLine,
} from '../utils/loader-pay';
import { convertQuantity } from '../utils/units';

/** Equal split of total volume across N loaders (pcs rounded; last gets remainder). */
export function splitVolume(
  total: number,
  loaderIds: string[],
  unit: Unit,
): { loaderId: string; quantity: number }[] {
  const n = loaderIds.length;
  if (n === 0 || !Number.isFinite(total) || total <= 0) return [];

  if (unit === 'pcs') {
    const whole = Math.round(total);
    const base = Math.floor(whole / n);
    let rem = whole - base * n;
    return loaderIds.map((loaderId) => {
      const extra = rem > 0 ? 1 : 0;
      if (rem > 0) rem -= 1;
      return { loaderId, quantity: base + extra };
    });
  }

  const raw = total / n;
  const rounded = loaderIds.map((loaderId, i) => {
    if (i === n - 1) {
      const used = Number(
        (raw * (n - 1)).toFixed(6),
      );
      return {
        loaderId,
        quantity: Number((total - used).toFixed(6)),
      };
    }
    return { loaderId, quantity: Number(raw.toFixed(6)) };
  });
  return rounded;
}

export function buildAssignments(
  loaders: Loader[],
  shares: { loaderId: string; quantity: number }[],
  unit: Unit,
): LoaderWorkAssignment[] {
  const byId = new Map(loaders.map((l) => [l.id, l]));
  return shares
    .filter((s) => s.quantity > 0)
    .map((s) => {
      const loader = byId.get(s.loaderId);
      if (!loader) {
        throw new Error(`Unknown loader ${s.loaderId}`);
      }
      const quantity = unit === 'pcs' ? Math.round(s.quantity) : s.quantity;
      return {
        loaderId: s.loaderId,
        quantity,
        earnings: calculateLoaderEarnings(loader, quantity, unit),
      };
    });
}

export function createLoaderWorkJob(input: {
  id: string;
  operationId: string | null;
  productId: string;
  unit: Unit;
  volumeMode: LoaderVolumeMode;
  assignments: LoaderWorkAssignment[];
  piecesPerTon: number;
  createdAt: string;
  operatorName: string;
}): LoaderWorkJob {
  const totalQuantity = Number(
    input.assignments
      .reduce((sum, a) => sum + a.quantity, 0)
      .toFixed(input.unit === 'pcs' ? 0 : 6),
  );

  return {
    id: input.id,
    operationId: input.operationId,
    productId: input.productId,
    unit: input.unit,
    totalQuantity,
    volumeMode: input.volumeMode,
    assignments: input.assignments,
    piecesPerTon: input.piecesPerTon,
    createdAt: input.createdAt,
    operatorName: input.operatorName,
  };
}

export interface LoaderShiftRow {
  loaderId: string;
  name: string;
  tons: number;
  pcs: number;
  earnings: number;
}

/** Compact day/shift totals per loader from recorded jobs. */
export function summarizeLoaderShift(
  loaders: Loader[],
  jobs: LoaderWorkJob[],
): LoaderShiftRow[] {
  const lines: LoaderPayLine[] = [];
  for (const job of jobs) {
    for (const a of job.assignments) {
      lines.push({
        loaderId: a.loaderId,
        quantity: a.quantity,
        unit: job.unit,
        piecesPerTon: job.piecesPerTon,
      });
    }
  }

  return loaders.map((loader) => {
    const tonTotals = calculateShiftTotals(loader, lines, 'ton');
    const pcsTotals = calculateShiftTotals(loader, lines, 'pcs');
    // Accrued pay: sum of recorded earnings (preserves per-job rates).
    const earnings = Number(
      jobs
        .flatMap((j) => j.assignments)
        .filter((a) => a.loaderId === loader.id)
        .reduce((s, a) => s + a.earnings, 0)
        .toFixed(2),
    );

    return {
      loaderId: loader.id,
      name: loader.name,
      tons: tonTotals.totalQuantity,
      pcs: pcsTotals.totalQuantity,
      earnings,
    };
  });
}

/** Preview earnings for draft shares before submit. */
export function previewEarnings(
  loaders: Loader[],
  shares: { loaderId: string; quantity: number }[],
  unit: Unit,
): { loaderId: string; quantity: number; earnings: number; rate: number }[] {
  const byId = new Map(loaders.map((l) => [l.id, l]));
  return shares.map((s) => {
    const loader = byId.get(s.loaderId)!;
    const quantity = unit === 'pcs' ? Math.round(s.quantity) : s.quantity;
    const rate = unit === 'ton' ? loader.ratePerTon : loader.ratePerPcs;
    return {
      loaderId: s.loaderId,
      quantity,
      earnings:
        quantity > 0 ? calculateLoaderEarnings(loader, quantity, unit) : 0,
      rate,
    };
  });
}

export function qtyInUnit(
  quantity: number,
  from: Unit,
  to: Unit,
  piecesPerTon: number,
): number {
  return convertQuantity(quantity, from, to, piecesPerTon);
}
