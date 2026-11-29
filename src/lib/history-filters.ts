import type { Operation, OperationType } from '../types/operation';
import type { Product } from '../types/product';

export type HistoryRange = 'today' | 'week' | 'all';
export type HistoryTypeFilter = 'all' | OperationType;

const TZ = 'Asia/Dushanbe';

function dayKeyInTz(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

function startOfTodayKey(): string {
  return dayKeyInTz(new Date().toISOString());
}

function daysAgoKey(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return dayKeyInTz(d.toISOString());
}

export function filterOperations(
  operations: Operation[],
  products: Product[],
  opts: {
    search: string;
    range: HistoryRange;
    type: HistoryTypeFilter;
  },
): Operation[] {
  const q = opts.search.trim().toLowerCase();
  const nameById = new Map(products.map((p) => [p.id, p.name.toLowerCase()]));
  const today = startOfTodayKey();
  const weekStart = daysAgoKey(6);

  return operations
    .filter((op) => {
      if (opts.type !== 'all' && op.type !== opts.type) return false;

      if (opts.range === 'today') {
        if (dayKeyInTz(op.createdAt) !== today) return false;
      } else if (opts.range === 'week') {
        const key = dayKeyInTz(op.createdAt);
        if (key < weekStart || key > today) return false;
      }

      if (!q) return true;
      const productName = nameById.get(op.productId) ?? '';
      return (
        op.counterparty.toLowerCase().includes(q) ||
        productName.includes(q)
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export type DebtUrgency = 'ok' | 'soon' | 'overdue' | 'none';

/** Highlight debt due: overdue, or within 3 calendar days. */
export function debtUrgency(debtDueAt: string | undefined): DebtUrgency {
  if (!debtDueAt) return 'none';
  const due = new Date(debtDueAt).getTime();
  if (Number.isNaN(due)) return 'none';
  const now = Date.now();
  if (due < now) return 'overdue';
  const threeDays = 3 * 24 * 60 * 60 * 1000;
  if (due - now <= threeDays) return 'soon';
  return 'ok';
}
