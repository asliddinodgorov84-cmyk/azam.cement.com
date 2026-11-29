import type { Loader } from '../types/loader';
import type { LoaderWorkJob } from '../types/loader-job';
import type { Operation } from '../types/operation';
import type { Product } from '../types/product';

export type AiLang = 'tg' | 'uz' | 'ru';

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiChatContext {
  products: Product[];
  operations: Operation[];
  loaders: Loader[];
  loaderJobs: LoaderWorkJob[];
}

export interface AiChatResponse {
  reply: string;
  mode: 'heuristic' | 'openai' | 'offline-fallback';
  suggestions: string[];
  lang?: AiLang;
}

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || '/api';

export function detectLang(text: string): AiLang {
  const q = text.toLowerCase().trim();
  if (!q) return 'uz';
  if (
    /[a-zʻʼ]/.test(q) &&
    /ombor|qarz|sotuv|yordam|nima|qancha|bugun|yukchi|haqi|kirim/.test(q)
  ) {
    return 'uz';
  }
  if (
    /[ғӯҳҷӣҒӮҲҶӢ]/.test(text) ||
    /\b(анбор|қарз|фурӯш|кӯмак|имрӯз|боркаш|маҳсулот|боқимонда|муҳлат)\b/i.test(
      q,
    )
  ) {
    return 'tg';
  }
  if (
    /[ўқғҳЎҚҒҲ]/.test(text) ||
    /\b(омбор|қолдиқ|сотув|ёрдам|бугун|грузчик|ҳақи|таҳлил|қарзлар|нима)\b/i.test(
      q,
    )
  ) {
    return 'uz';
  }
  if (/[а-яё]/i.test(q)) return 'ru';
  if (/[a-z]/.test(q)) return 'uz';
  return 'ru';
}

function suggestionsFor(lang: AiLang): string[] {
  if (lang === 'tg') {
    return [
      'Дар анбор чӣ ҳаст?',
      'Қарзҳои муҳлаташ гузашта?',
      'Ҳаққи боркашон',
      'Таҳлили имрӯз',
    ];
  }
  if (lang === 'ru') {
    return [
      'Что на складе?',
      'Какие долги просрочены?',
      'Зарплата грузчиков',
      'Сводка за сегодня',
    ];
  }
  return [
    'Складда нима бор?',
    'Қайси қарзлар муддати ўтган?',
    'Грузчиклар ҳақи',
    'Бугунги таҳлил',
  ];
}

function localHeuristic(message: string, ctx: AiChatContext): AiChatResponse {
  const lang = detectLang(message);
  const q = message.toLowerCase();
  const suggestions = suggestionsFor(lang);

  if (/склад|остат|қолдиқ|боқимонда|анбор|ombor|stock|цемент/.test(q)) {
    const lines = ctx.products.map(
      (p) =>
        `• ${p.name}: ${p.stockTons.toLocaleString('ru-RU', { maximumFractionDigits: 3 })} т / ${p.stockPcs.toLocaleString('ru-RU')} шт.`,
    );
    const title =
      lang === 'tg'
        ? 'Боқимонда (офлайн):'
        : lang === 'ru'
          ? 'Склад (офлайн):'
          : 'Склад (офлайн):';
    return {
      reply: `${title}\n${lines.join('\n')}`,
      mode: 'offline-fallback',
      suggestions,
      lang,
    };
  }

  if (/долг|қарз|debt|муҳлат/.test(q)) {
    const debts = ctx.operations.filter((o) => o.type === 'debt');
    const reply =
      debts.length === 0
        ? lang === 'tg'
          ? 'Қарз нест (офлайн).'
          : lang === 'ru'
            ? 'Долгов нет (офлайн).'
            : 'Қарз йўқ (офлайн).'
        : lang === 'tg'
          ? `Қарзҳо: ${debts.length}. Таърихро кушоед.`
          : lang === 'ru'
            ? `Долгов: ${debts.length}. Откройте историю.`
            : `Долгов: ${debts.length}. Тарихни очинг.`;
    return { reply, mode: 'offline-fallback', suggestions, lang };
  }

  const down = {
    tg: 'Сервер хомӯш аст. operator-backend-ро фаъол кунед.',
    uz: 'Backend ҳали уланмаган. operator-backend ни ишга туширинг.',
    ru: 'Backend недоступен. Запустите operator-backend.',
  };
  return {
    reply: down[lang],
    mode: 'offline-fallback',
    suggestions,
    lang,
  };
}

export async function sendAiChat(input: {
  message: string;
  context: AiChatContext;
  history: AiChatMessage[];
}): Promise<AiChatResponse> {
  const lang = detectLang(input.message);
  try {
    const res = await fetch(`${API_BASE}/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: input.message,
        context: input.context,
        history: input.history,
        lang,
      }),
    });
    if (!res.ok) {
      throw new Error(`AI HTTP ${res.status}`);
    }
    const data = (await res.json()) as AiChatResponse;
    return {
      reply: data.reply,
      mode: data.mode || 'heuristic',
      suggestions: data.suggestions || suggestionsFor(lang),
      lang: data.lang || lang,
    };
  } catch {
    return localHeuristic(input.message, input.context);
  }
}
