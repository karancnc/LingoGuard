# Setup

## Requirements

- Node.js 24
- npm
- Chromium for Playwright (`npx playwright install chromium`)
- A Supabase project for shared or production data
- An AI API key only if you want generated explanations

## Install

```bash
npm install
npx playwright install chromium
copy .env.example .env.local
```

On macOS or Linux, use `cp .env.example .env.local`.

## Local development without Supabase

Leave the Supabase variables empty and run `npm run dev`.

The signup and login forms create accounts in `.data/db.json`. Passwords are hashed with scrypt. The session cookie is HMAC-signed. A banner on the dashboard says this is development auth.

Forgot password does not send email in this mode. The response shows the reset link on the page.

`NODE_ENV=production` refuses this mode unless `ALLOW_DEV_AUTH=true`. Do not enable that on a public server. Configure Supabase instead.

## Supabase

1. Create a project at https://supabase.com.
2. Run `supabase/migrations/20261211000000_init.sql` in the SQL editor, then `supabase/migrations/20261211160000_visual_comparisons.sql`. The first creates the localization tables, indexes, row level security, the profile trigger, and a private `scan-screenshots` bucket. The second adds `visual_comparisons` for saved Figma versus website requests. Phase 1 does not call the Figma API.
3. In Authentication, set the site URL to `APP_URL` and allow `/auth/callback`.
4. Copy the project URL and the anon (or publishable) key into:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

5. Copy the service role key, or the newer secret key, into `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY`.

The anon key is used in the browser session. The service role key is read only on the server by the worker and by storage uploads. It is not prefixed with `NEXT_PUBLIC_` and must not be imported into client components.

The worker needs the service role key because a background job does not have the user's session cookie. User-facing API routes use the signed-in Supabase client so row level security still applies.

Restart the server after changing `.env.local`.

## AI provider

Deterministic checks run when `AI_API_KEY` is empty.

```
AI_PROVIDER=gemini
AI_API_KEY=
AI_BASE_URL=
AI_MODEL=
```

`AI_PROVIDER=gemini` calls the native `generateContent` endpoint. The default base is `https://generativelanguage.googleapis.com/v1beta` and the default model is `gemini-2.5-flash`. If the model rejects `responseMimeType`, the request is retried without it.

Set `AI_BASE_URL` to a URL ending in `/v1` or containing `/openai` to use Gemini's OpenAI-compatible chat endpoint instead.

Any other `AI_PROVIDER` uses `POST {AI_BASE_URL}/chat/completions` with a bearer token. The default base for `openai` is `https://api.openai.com/v1` and the default model is `gpt-4o-mini`. If the provider returns an error for `response_format`, the client retries without that field.

The model must return JSON. Findings that quote text which was not extracted are discarded.

## Playwright

Browser scanning imports `playwright` on the server only. Install Chromium on every machine or image that runs the worker:

```bash
npx playwright install chromium
```

The Docker image installs Chromium and its system libraries during the build.

## Environment reference

See `.env.example`.

| Variable | Role |
| --- | --- |
| `APP_URL` | Public origin used in auth redirects |
| `MAX_PAGES_PER_SCAN` | Hard cap, default 30 |
| `SCAN_TIMEOUT_MS` | Whole-scan limit, default 300000 |
| `SCREENSHOT_STORAGE_BUCKET` | Supabase bucket name |
| `SCAN_WORKER_MODE` | `inprocess`, `external`, or `off` |
| `SCAN_ALLOW_LOCALHOST` | Allows loopback targets. Test use only |

`SCAN_ALLOW_LOCALHOST=true` disables part of the SSRF protection. Do not set it in a deployed environment.

## Database migrations

The SQL file is idempotent for the objects it creates, except policies: run it once on an empty project. Re-running policy creation fails if those policies already exist. Drop the named policies first if you need to apply it again.

## Run a scan locally

1. Sign up.
2. Create a project and set a base URL for each language. Path, subdomain, query, and fully separate origins are supported.
3. Open New scan, choose sitemap, crawl, or manual URLs, choose viewports, and start.
4. The scan row stays `pending` until the worker claims it, then `running`, then `completed` or `failed`.
5. Open the scan to filter issues, change status, and export CSV or PDF.

The included fixture site is for automated tests. Point a manual scan at it only when `SCAN_ALLOW_LOCALHOST=true`.

## Tests

```bash
npm test
npm run test:e2e
```

`npm test` starts a local HTTP server for `fixtures/test-site` and scans it with Playwright. It does not call random public websites.

## Docker

```bash
copy .env.example .env
docker compose up --build
```

The `app` service serves the site. The `worker` service runs `npm run worker`. Both share the `.data` volume so local screenshots and the development database stay available if Supabase storage is not configured.

Supabase itself is not started by Compose. Use a hosted project and put its keys in `.env`.

## Deployment limits

- Do not run the Playwright worker inside a short serverless request. Use `SCAN_WORKER_MODE=external` and a long-lived Node process.
- In-process mode is for `next dev` and a long-running `next start`. A platform that freezes the process after the response will leave scans at `pending`.
- The rate limit is in memory and applies per process.
- PDF export uses standard fonts. Characters outside Latin-1 are replaced in the PDF. CSV keeps the original Unicode.
- Screenshot files are written locally and uploaded to Supabase Storage when the service key and bucket exist. The download routes check the signed-in user before streaming a file.
- This repository does not include billing, email delivery for the development store, or a hosted queue such as Redis. The worker polls the `scans` table, which is the seam for a later queue.
