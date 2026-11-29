import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { Loader } from '../types/loader';
import type { LoaderWorkJob } from '../types/loader-job';
import type { Operation } from '../types/operation';
import type { Product } from '../types/product';
import {
  sendAiChat,
  type AiChatMessage,
  type AiChatResponse,
} from '../services/ai';

interface AiAssistantProps {
  products: Product[];
  operations: Operation[];
  loaders: Loader[];
  loaderJobs: LoaderWorkJob[];
}

const STARTERS = [
  'Складда нима бор?',
  'Қайси қарзлар муддати ўтган?',
  'Грузчиклар ҳақи қанча?',
  'Бугунги таҳлил',
];

export function AiAssistant({
  products,
  operations,
  loaders,
  loaderJobs,
}: AiAssistantProps) {
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Салом! TG / UZ / RU — савол забонро муайян мекунам ва ҳамон забон ҷавоб медиҳам.\nUz: savolingiz tilida javob.\nRu: отвечу на языке вопроса.',
    },
  ]);
  const [suggestions, setSuggestions] = useState<string[]>([
    'Что на складе?',
    'Складда нима бор?',
    'Дар анбор чӣ ҳаст?',
    'Сводка за сегодня',
  ]);
  const [mode, setMode] = useState<AiChatResponse['mode'] | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open, busy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function ask(text: string) {
    const message = text.trim();
    if (!message || busy) return;

    const history = messages;
    setMessages((prev) => [...prev, { role: 'user', content: message }]);
    setInput('');
    setBusy(true);

    try {
      const res = await sendAiChat({
        message,
        history,
        context: { products, operations, loaders, loaderJobs },
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply },
      ]);
      setSuggestions(res.suggestions.length ? res.suggestions : STARTERS);
      setMode(res.mode);
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  return (
    <>
      <button
        type="button"
        className="ai-fab"
        aria-expanded={open}
        aria-controls={open ? titleId : undefined}
        onClick={() => setOpen(true)}
      >
        AI ёрдам
      </button>

      {open && (
        <div className="ai-drawer" role="presentation">
          <button
            type="button"
            className="ai-drawer__backdrop"
            aria-label="Ёпиш"
            onClick={() => setOpen(false)}
          />
          <aside
            className="ai-drawer__panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
          >
            <header className="ai-drawer__head">
              <div>
                <h2 id={titleId} className="ai-drawer__title">
                  AI ёрдамчи
                </h2>
                <p className="ai-drawer__sub">
                  {mode === 'openai'
                    ? 'OpenAI'
                    : mode === 'offline-fallback'
                      ? 'Офлайн fallback'
                      : 'Эвристика / offline'}
                </p>
              </div>
              <button
                type="button"
                className="ai-drawer__close"
                onClick={() => setOpen(false)}
              >
                ✕
              </button>
            </header>

            <div className="ai-drawer__messages" ref={listRef}>
              {messages.map((m, i) => (
                <div
                  key={`${m.role}-${i}`}
                  className={
                    m.role === 'user'
                      ? 'ai-bubble ai-bubble--user'
                      : 'ai-bubble ai-bubble--bot'
                  }
                >
                  <pre className="ai-bubble__text">{m.content}</pre>
                </div>
              ))}
              {busy && (
                <div className="ai-bubble ai-bubble--bot ai-bubble--typing">
                  …
                </div>
              )}
            </div>

            <div className="ai-drawer__suggestions">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="ai-chip"
                  disabled={busy}
                  onClick={() => void ask(s)}
                >
                  {s}
                </button>
              ))}
            </div>

            <form className="ai-drawer__form" onSubmit={handleSubmit}>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Савол ёзинг…"
                disabled={busy}
                autoComplete="off"
              />
              <button type="submit" disabled={busy || !input.trim()}>
                Юбор
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
