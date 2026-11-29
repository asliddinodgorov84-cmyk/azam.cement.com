/**
 * Headless E2E scenarios against the mock OperatorApi.
 * Run: npm run qa
 */
import { createMockOperatorApi } from '../src/services/api';
import { mockProducts } from '../src/mocks';
import { convertQuantity, tonsToPcs } from '../src/utils/units';
import { summarizeLoaderShift } from '../src/lib/loader-jobs';
import { createLoaderWorkJob, buildAssignments, splitVolume } from '../src/lib/loader-jobs';
import { sessionCashTotal } from '../src/lib/corrections';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

function approxEq(a: number, b: number, eps = 1e-6) {
  return Math.abs(a - b) <= eps;
}

async function main() {
  const api = createMockOperatorApi();
  const operator = 'QA Bot';
  const productId = 'prod-m500-50';
  const ppt = mockProducts.find((p) => p.id === productId)!.piecesPerTon;

  // --- 1) Stock in increases ---
  const beforeIn = (await api.getProducts()).find((p) => p.id === productId)!;
  const inResult = await api.createOperation(
    {
      type: 'in',
      productId,
      counterparty: 'Tojikcement Plant',
      unit: 'ton',
      quantity: 10,
      amount: 7800,
    },
    operator,
  );
  const afterIn = inResult.products.find((p) => p.id === productId)!;
  assert(
    approxEq(afterIn.stockTons, beforeIn.stockTons + 10),
    `in ↑ tons: ${beforeIn.stockTons} → ${afterIn.stockTons}`,
  );
  assert(
    afterIn.stockPcs === tonsToPcs(afterIn.stockTons, ppt),
    'in keeps pcs in sync with tons',
  );
  console.log('✓ stock in increases tons+pcs');

  // --- 2) Debt sale decreases stock + appears in history with due ---
  const beforeDebt = afterIn;
  const debtDueAt = '2026-12-20T18:00:00+05:00';
  const debt = await api.createOperation(
    {
      type: 'debt',
      productId,
      counterparty: 'ИП Тест',
      unit: 'ton',
      quantity: 5,
      amount: 3900,
      debtDueAt,
    },
    operator,
  );
  const afterDebt = debt.products.find((p) => p.id === productId)!;
  assert(
    approxEq(afterDebt.stockTons, beforeDebt.stockTons - 5),
    `debt ↓ tons: ${beforeDebt.stockTons} → ${afterDebt.stockTons}`,
  );
  assert(debt.operation.type === 'debt', 'debt type');
  assert(
    debt.operation.type === 'debt' && debt.operation.debtDueAt === debtDueAt,
    'debt due datetime stored',
  );
  const ops = await api.getOperations();
  assert(
    ops.some((o) => o.id === debt.operation.id),
    'debt in history',
  );
  console.log('✓ debt sale ↓ stock + history + due');

  // --- 3) Oversell rejected ---
  let oversellBlocked = false;
  try {
    await api.createOperation(
      {
        type: 'sale',
        productId,
        counterparty: 'Huge Buyer',
        unit: 'ton',
        quantity: afterDebt.stockTons + 1000,
        amount: 1,
      },
      operator,
    );
  } catch {
    oversellBlocked = true;
  }
  assert(oversellBlocked, 'oversell must throw');
  console.log('✓ oversell blocked');

  // --- 4) Empty validation ---
  let emptyBlocked = false;
  try {
    await api.createOperation(
      {
        type: 'sale',
        productId,
        counterparty: '  ',
        unit: 'ton',
        quantity: 1,
        amount: 10,
      },
      operator,
    );
  } catch {
    emptyBlocked = true;
  }
  assert(emptyBlocked, 'empty counterparty blocked');
  console.log('✓ empty submit blocked');

  // --- 5) Loader work auto-pay in shift summary ---
  const loaders = await api.getLoaders();
  const shares = splitVolume(4, [loaders[0].id, loaders[1].id], 'ton');
  const assignments = buildAssignments(loaders, shares, 'ton');
  const job = createLoaderWorkJob({
    id: 'lj-e2e-1',
    operationId: debt.operation.id,
    productId,
    unit: 'ton',
    volumeMode: 'split',
    assignments,
    piecesPerTon: ppt,
    createdAt: new Date().toISOString(),
    operatorName: operator,
  });
  await api.addLoaderWork(job);
  const jobs = await api.getLoaderJobs();
  const summary = summarizeLoaderShift(loaders, jobs);
  const row0 = summary.find((r) => r.loaderId === loaders[0].id)!;
  assert(row0.tons > 0, 'loader tons accrued');
  assert(row0.earnings > 0, 'loader pay accrued');
  assert(
    approxEq(row0.earnings, loaders[0].ratePerTon * row0.tons, 0.02),
    'pay ≈ rate × tons',
  );
  console.log('✓ loader work → shift summary pay');

  // --- 6) Correction keeps row + audit reason ---
  const corrected = await api.correctOperation(
    debt.operation.id,
    {
      type: 'debt',
      counterparty: 'ИП Тест (уточн.)',
      productId,
      unit: 'ton',
      quantity: 4,
      amount: 3120,
      debtDueAt,
    },
    'Клиент забрал на тонну меньше',
    operator,
  );
  assert(corrected.operation.status === 'corrected', 'status corrected');
  assert(corrected.operation.corrections.length >= 1, 'audit entry present');
  assert(
    corrected.operation.corrections.at(-1)?.reason.includes('тонну'),
    'reason stored',
  );
  const stillThere = (await api.getOperations()).find(
    (o) => o.id === debt.operation.id,
  );
  assert(stillThere, 'row kept (no delete)');
  assert(stillThere!.quantity === 4, 'qty updated');
  // Stock: debt was 5, corrected to 4 → one ton returned
  const afterCorr = corrected.products.find((p) => p.id === productId)!;
  assert(
    approxEq(afterCorr.stockTons, afterDebt.stockTons + 1),
    `correction restocks 1t: ${afterDebt.stockTons} → ${afterCorr.stockTons}`,
  );
  console.log('✓ correction keeps row + reason/audit + stock adjust');

  // --- 7) Unit switch math: no rounding bugs ---
  const tons = 12.5;
  const pcs = convertQuantity(tons, 'ton', 'pcs', 20);
  assert(pcs === 250, `12.5t × 20 = 250 pcs, got ${pcs}`);
  const back = convertQuantity(pcs, 'pcs', 'ton', 20);
  assert(approxEq(back, 12.5), `250 pcs → 12.5t, got ${back}`);
  const stripPcs = tonsToPcs(afterCorr.stockTons, ppt);
  assert(
    stripPcs === afterCorr.stockPcs,
    `strip/table pcs match: ${stripPcs} vs ${afterCorr.stockPcs}`,
  );
  console.log('✓ Тонны/Штуки conversion stable');

  // --- Cash total finite ---
  const cash = sessionCashTotal(await api.getOperations());
  assert(Number.isFinite(cash), 'cash total finite');
  console.log(`✓ session cash total = ${cash}`);

  console.log('\nAll E2E scenarios passed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
