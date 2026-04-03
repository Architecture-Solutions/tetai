# Tech Stack

## Core
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5 (strict mode)
- **UI**: React 19
- **Styling**: Tailwind CSS v4 (via `@tailwindcss/postcss`)
- **Fonts**: Geist Sans + Geist Mono (via `next/font/google`)

## Database
- **Provider**: Supabase (PostgreSQL)
- **Client**: `@supabase/supabase-js` for browser/server usage
- **Auth**: Supabase Auth (via `@supabase/ssr` for Next.js App Router)
- **Environment variables**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- **Client helpers**: `src/lib/supabase/client.ts` (browser), `src/lib/supabase/server.ts` (server components / route handlers)

## Tooling
- **Linter**: ESLint 9 with `eslint-config-next`
- **Module resolution**: `bundler` mode, path alias `@/*` → `src/*`

## Common Commands

```bash
npm run dev      # Start development server
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

## AI
- **Provider**: Anthropic Claude (via `@anthropic-ai/sdk`)
- **Usage**: Generate TOEIC questions, evaluate answers, and produce explanations
- **Integration**: Server-side only (Route Handlers or Server Actions) — never expose the API key to the client
- **Environment variable**: `ANTHROPIC_API_KEY` (server-only)

## Notes
- No test framework is configured yet
- No state management library installed
- Tailwind config is handled via PostCSS (`postcss.config.mjs`)
