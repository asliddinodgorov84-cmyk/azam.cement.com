import { StockStrip } from './components/StockStrip';
import {
  OperationForm,
  type OperationSubmitPayload,
} from './components/OperationForm';
import { RecentOperations } from './components/RecentOperations';
import { LoaderWorkForm } from './components/LoaderWorkForm';
import type { LoaderWorkSubmitPayload } from './components/LoaderWorkForm';
import { LoaderShiftSummary } from './components/LoaderShiftSummary';
import { OperationsHistory } from './components/OperationsHistory';
import { SessionCashBar } from './components/SessionCashBar';
import { AiAssistant } from './components/AiAssistant';
import { SalesAnalyticsPanel } from './components/SalesAnalyticsPanel';
import { useOperatorSession } from './hooks/useOperatorSession';
import type { CorrectionFields } from './lib/corrections';
import './App.css';

export default function App() {
  const session = useOperatorSession();

  async function handleSubmit(payload: OperationSubmitPayload) {
    await session.createOperation(payload);
  }

  async function handleLoaderWork(payload: LoaderWorkSubmitPayload) {
    await session.addLoaderWork(payload.job);
  }

  async function handleCorrect(
    operationId: string,
    fields: CorrectionFields,
    reason: string,
  ) {
    await session.correctOperation(operationId, fields, reason);
  }

  if (!session.ready) {
    return (
      <div className="app app--loading">
        <div className="app__glow" aria-hidden="true" />
        <p className="app__loading">Загрузка сессии…</p>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="app__glow" aria-hidden="true" />
      <header className="app__header">
        <p className="app__brand">Cement Yard</p>
        <h1 className="app__heading">Экран оператора</h1>
        <p className="app__lede">
          Остатки, операции, сдельная оплата и журнал с корректировками — через
          единый API-слой (сейчас mock, позже HTTP).
        </p>
      </header>

      <main className="app__main">
        {session.error && (
          <p className="app__banner" role="alert">
            {session.error}
            <button
              type="button"
              className="app__banner-dismiss"
              onClick={session.clearError}
            >
              Скрыть
            </button>
          </p>
        )}

        <StockStrip
          products={session.products}
          unit={session.unit}
          onUnitChange={session.setUnit}
        />

        <SessionCashBar
          cashTotal={session.cashTotal}
          operationCount={session.operations.length}
          loaderPayTotal={session.loaderPayTotal}
        />

        <div className="app__work">
          <OperationForm
            products={session.products}
            unit={session.unit}
            counterparties={session.counterparties}
            operatorName={session.operatorName}
            onSubmit={(payload) => {
              void handleSubmit(payload);
            }}
          />
          <RecentOperations
            operations={session.operations}
            products={session.products}
          />
        </div>

        <div className="app__payroll">
          <LoaderWorkForm
            loaders={session.loaders}
            products={session.products}
            operations={session.operations}
            unit={session.unit}
            operatorName={session.operatorName}
            onSubmit={(payload) => {
              void handleLoaderWork(payload);
            }}
          />
          <LoaderShiftSummary
            loaders={session.loaders}
            jobs={session.loaderJobs}
          />
        </div>

        <OperationsHistory
          operations={session.operations}
          products={session.products}
          unit={session.unit}
          onCorrect={(id, fields, reason) => {
            void handleCorrect(id, fields, reason);
          }}
        />
      </main>

      <SalesAnalyticsPanel
        operations={session.operations}
        defaultOpen
      />
      <AiAssistant
        products={session.products}
        operations={session.operations}
        loaders={session.loaders}
        loaderJobs={session.loaderJobs}
      />
    </div>
  );
}
