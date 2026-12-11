# LingoGuard AI

LingoGuard AI scans multilingual websites in a real browser and records localization defects: missing translations, source text left on translated pages, text overflow, layout overlap, broken links, metadata gaps, language navigation, and terminology conflicts.

The dashboard reads those saved results. It does not ship with sample metrics.

## Quick start

```bash
npm install
npx playwright install chromium
copy .env.example .env.local
npm run dev
```

Open http://localhost:3000. Without Supabase keys, the app uses a clearly labeled local development account store in `.data/`. That store is not production authentication.

The scan worker starts inside `npm run dev` and `npm start` unless `SCAN_WORKER_MODE=external` or `SCAN_WORKER_MODE=off`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Next.js development server and in-process scan worker |
| `npm run worker` | Standalone scan worker |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Unit tests and the local fixture scan |
| `npm run test:e2e` | Playwright browser test for the landing and signup pages |
| `npm run build` | Production build |

## Documentation

- [SETUP.md](SETUP.md) — Supabase, AI providers, Playwright, migrations, Docker
- [ARCHITECTURE.md](ARCHITECTURE.md) — scanning pipeline, data model, security, and deployment limits

## What is verified

`npm test` covers URL blocking, sitemap and crawl rules, language detection, translation and overflow rules, AI response validation, project ownership, scan creation, issue status changes, Figma design URL parsing, visual comparison request ownership, and a Playwright scan of `fixtures/test-site`.

A running dev server is not, by itself, a production-ready deployment. Hosted serverless platforms need the separate worker described in SETUP.md, and production sign-in needs Supabase.
