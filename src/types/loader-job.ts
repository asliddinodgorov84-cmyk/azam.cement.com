import type { Unit } from './operation';

/** How volume is assigned across selected loaders for one job. */
export type LoaderVolumeMode = 'split' | 'individual';

/** One loader’s share of a piecework job — API-ready shape. */
export interface LoaderWorkAssignment {
  loaderId: string;
  quantity: number;
  /** Snapshot of earnings at record time (rate × qty). */
  earnings: number;
}

/**
 * In-session loader piecework job.
 * Ready to POST later: keep ids + scalars, no nested Loader objects.
 */
export interface LoaderWorkJob {
  id: string;
  /** Existing in/sale operation, or null for free entry. */
  operationId: string | null;
  productId: string;
  unit: Unit;
  /** Job total in `unit` (sum of assignments). */
  totalQuantity: number;
  volumeMode: LoaderVolumeMode;
  assignments: LoaderWorkAssignment[];
  piecesPerTon: number;
  createdAt: string;
  operatorName: string;
}
