# Operator screen — Steps 3–6 + AI

Vite + React + TypeScript cement operator UI: stock, operations, loaders, audited history, motion polish, and AI assistant drawer.

## Ishga tushirish / Run

```bash
# 1) Backend (AI + optional HTTP API)
cd docs/operator-backend
npm start
# http://127.0.0.1:8787

# 2) Frontend
cd docs/operator-app
rm -rf node_modules   # if stale empty dirs on store mount
npm install
npm run dev -- --host 0.0.0.0
# http://localhost:5173  (proxies /api → backend)
```

```bash
npm run build
npm run lint
npm run qa
```

### Env

| Variable | Where | Meaning |
|----------|-------|---------|
| `VITE_API_BASE` | frontend `.env.local` | Default `/api` (Vite proxy) |
| `OPENAI_API_KEY` | **backend** only | Optional smarter AI; heuristics always work offline |
| `OPENAI_MODEL` | backend | Default `gpt-4o-mini` |
| `PORT` / `HOST` | backend | Default `8787` / `127.0.0.1` |

## AI ёрдамчи

Floating **AI ёрдам** opens a drawer. Asks about stock / debt / sales / loaders (UZ+RU). Calls `POST /api/ai/chat`. If backend is down, a tiny client fallback answers stock/debt basics.

## Layout

```text
src/
  services/api.ts     typed OperatorApi (mock session)
  services/ai.ts      chat client → /api/ai/chat
  components/AiAssistant.tsx
  hooks/useOperatorSession.ts
  …
```

Motion: section enter, staggered list/cards, hover lift, press feedback — calm amber/teal atmosphere, no purple glow.
