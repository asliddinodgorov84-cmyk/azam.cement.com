import type { Operation } from '../types/operation';

export interface SalesTrendPoint {
  date: string;
  amount: number;
}

export interface SalesAnalytics {
  saleTotal: number;
  debtOutstanding: number;
  debtOverdue: number;
  revenueTotal: number;
  todayRevenue: number;
  saleCount: number;
  debtCount: number;
  avgTicket: number;
  trendDirection: 'up' | 'down' | 'flat';
  trend: SalesTrendPoint[];
  generatedAt: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || '/api';

/** Local compute — same shape as GET /api/analytics/sales (session ops). */
export function computeSalesAnalytics(operations: Operation[]): SalesAnalytics {
  const now = new Date();
  const sales = operations.filter((o) => o.type === 'sale');
  const debts = operations.filter((o) => o.type === 'debt');
  const revenueOps = [...sales, ...debts];
  const sum = (list: Operation[]) =>
    Number(list.reduce((s, o) => s + o.amount, 0).toFixed(2));

  const saleTotal = sum(sales);
  const debtOutstanding = sum(debts);
  const revenueTotal = Number((saleTotal + debtOutstanding).toFixed(2));
  const nowMs = now.getTime();
  const debtOverdue = sum(
    debts.filter(
      (o) => o.type === 'debt' && o.debtDueAt && new Date(o.debtDueAt).getTime() < nowMs,
    ),
  );

  const dayFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dushanbe',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const todayKey = dayFmt.format(now);
  const days: string[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    days.push(dayFmt.format(d));
  }
  const byDay: Record<string, number> = Object.fromEntries(
    days.map((k) => [k, 0]),
  );
  for (const o of revenueOps) {
    const key = dayFmt.format(new Date(o.createdAt));
    if (key in byDay) {
      byDay[key] = Number((byDay[key] + o.amount).toFixed(2));
    }
  }
  const trend = days.map((date) => ({ date, amount: byDay[date] }));
  const firstHalf = trend.slice(0, 3).reduce((s, t) => s + t.amount, 0);
  const secondHalf = trend.slice(3).reduce((s, t) => s + t.amount, 0);
  let trendDirection: SalesAnalytics['trendDirection'] = 'flat';
  if (secondHalf > firstHalf * 1.05) trendDirection = 'up';
  else if (secondHalf < firstHalf * 0.95) trendDirection = 'down';

  return {
    saleTotal,
    debtOutstanding,
    debtOverdue,
    revenueTotal,
    todayRevenue: byDay[todayKey] || 0,
    saleCount: sales.length,
    debtCount: debts.length,
    avgTicket:
      revenueOps.length > 0
        ? Number((revenueTotal / revenueOps.length).toFixed(2))
        : 0,
    trendDirection,
    trend,
    generatedAt: now.toISOString(),
  };
}

export async function fetchSalesAnalytics(
  fallbackOps: Operation[],
): Promise<SalesAnalytics> {
  try {
    const res = await fetch(`${API_BASE}/analytics/sales`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as SalesAnalytics;
  } catch {
    return computeSalesAnalytics(fallbackOps);
  }
}
