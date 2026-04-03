# Project Structure

```
src/
  app/                  # Next.js App Router root
    layout.tsx          # Root layout (fonts, global styles, metadata)
    page.tsx            # Home page (/)
    globals.css         # Global CSS / Tailwind base styles
    favicon.ico
public/                 # Static assets served at /
.kiro/
  steering/             # AI assistant steering documents
next.config.ts          # Next.js configuration
tsconfig.json           # TypeScript configuration
postcss.config.mjs      # PostCSS / Tailwind configuration
eslint.config.mjs       # ESLint configuration
```

## Conventions
- All source code lives under `src/`
- Use the `@/` alias for imports from `src/` (e.g. `import Foo from '@/components/Foo'`)
- New pages go in `src/app/` following Next.js App Router file conventions (`page.tsx`, `layout.tsx`, `loading.tsx`, etc.)
- Shared components should live in `src/components/`
- Utility/helper functions should live in `src/lib/` or `src/utils/`
- Co-locate component-specific styles with the component when possible; use Tailwind utility classes as the primary styling approach
- Prefer server components by default; add `'use client'` only when client-side interactivity is needed
