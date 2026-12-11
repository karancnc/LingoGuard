# Architecture

## Request path

The App Router UI lives in `src/app`. Dashboard routes are wrapped by `src/proxy.ts`, which only checks that a session cookie exists, and by the dashboard layout, which loads the user and redirects when the session is invalid.

API routes in `src/app/api` validate JSON with Zod and call service functions. Those functions enforce ownership by passing the user id into the store. A missing row is a 404 for the caller.

## Authentication

`src/lib/config.ts` selects the mode.

- Supabase mode uses `@supabase/ssr` cookies and `supabase.auth`.
- Development mode hashes passwords, stores users in `.data/db.json`, and sets an httpOnly `lg_session` cookie. It is labeled in the UI and refused in production unless `ALLOW_DEV_AUTH=true`.

Server-only modules import `server-only` so the service role client cannot be bundled into the browser.

## Data

`src/lib/db/types.ts` is the store interface. `local-store.ts` implements it with a locked JSON file. `supabase-store.ts` implements it with the SQL schema in `supabase/migrations`.

Request handlers use the user-scoped Supabase client. The worker uses the service role client because it has no user cookie. Row level security remains the backstop for every user-facing query.

`website_name`, scan `config`, issue `title`, page `viewport`, and report `format` are stored in addition to the minimum columns so the product can show them without overloading unrelated fields.

Quality score starts at 100 and subtracts 15, 8, 4, or 1 for each critical, high, medium, or low issue, floored at 0. Ignored issues are left out of dashboard totals.

## Scan pipeline

`POST /api/scans` inserts a `pending` row and returns. It does not launch Chromium.

`src/instrumentation.ts` starts `src/lib/scanner/worker.ts` in the Node.js server when `SCAN_WORKER_MODE` is `inprocess`. Docker sets `external` and runs `src/workers/scan-worker.ts` instead. The worker claims one pending scan by flipping it to `running`, then calls `execute-scan.ts`.

`scan-pipeline.ts`:

1. Validates the source URL and every language base with the SSRF guard.
2. Discovers pages from a sitemap, a same-site crawl, or a manual list. Results are normalized, de-duplicated, filtered by exclusion patterns, and capped.
3. Maps each source URL onto the other languages with the saved base URLs. Separate domains and subdomains work because the mapper uses those bases rather than a single path rule.
4. Opens each page in Chromium at the selected viewport, extracts visible text, and saves a screenshot.
5. Runs translation, overflow, layout, link, metadata, language-navigation, and terminology checks.
6. Optionally asks the AI provider to explain findings. Text that was not extracted is dropped.
7. Writes pages and issues, then marks the scan completed or failed.

Cancellation is checked between pages. The browser context is closed in a `finally` block. A cancelled scan is not overwritten with `completed` or `failed`.

## Checks

- Missing translation: a stable `#id` element is absent, or its text is empty. A single identical word is not treated as an error.
- Untranslated text: the same multi-word string remains on a different language. Brand names, SKUs, URLs, numbers, and the technical-term list are ignored.
- Overflow: `scrollWidth` or `scrollHeight` exceeds the client box, the element clips or is a control, and it is not marked as an intentional scroll container.
- Layout: matched elements newly overlap, collapse, or leave the viewport. A plain vertical shift is not reported.
- Links: empty or `javascript:` destinations, submit buttons without a form, and same-site responses of 400 or higher. Forms are not submitted.
- Metadata: title, description, `html lang`, and hreflang or language links.

## SSRF

`src/lib/security/url-guard.ts` allows only `http` and `https`, rejects credentials, localhost names, private and metadata IP ranges, and hostnames whose DNS answers include those ranges. Redirects are followed manually and each hop is checked again. Playwright aborts any request whose host fails the same check.

`SCAN_ALLOW_LOCALHOST` is the only bypass, and the API reads it from the server environment. Clients cannot send a flag that turns it on.

Residual risk: DNS can change between the check and the connection. The guard resolves immediately before the request and documents that it does not pin the socket to the resolved address.

## Files

Screenshots and reports are stored under `.data` and, when configured, uploaded to the private Supabase bucket. Download routes require a session and a key that starts with that user's id. Paths that escape the storage root are rejected. Issue text is rendered as React text, not as HTML.

## Tests

Pure checks are covered without a browser. `tests/unit/fixture-scan.test.ts` serves `fixtures/test-site` and expects:

- German `#add-to-cart` empty (`missing_translation`)
- French `Welcome to our store` and `Add to cart` (`untranslated_text`)
- Japanese `#promo` clipped (`text_overflow`)
- English support link returning 404 (`broken_link`)

## Visual comparison

`/dashboard/visual-comparison` is separate from localization scans. Phase 1 saves a request. It does not call Figma, launch Chromium, or invent mismatch findings.

1. The form posts to `POST /api/visual-comparisons`.
2. `src/lib/figma/parse-url.ts` accepts `https://figma.com` and `https://www.figma.com` design, file, and prototype links. It reads the file key, uses the branch key when the path contains `/branch/`, and turns `node-id=12-34` into `12:34`. A typed node ID replaces the query value. Community links are rejected. The server does not fetch the Figma URL.
3. The website URL goes through the same SSRF guard as scans. Private hosts, localhost, and credentials are rejected.
4. The row is stored with status `saved` in `.data/db.json` or `public.visual_comparisons`. Row level security limits that table to `auth.uid() = user_id`. A user can save 50 requests, and 20 creates per hour.
5. The page lists those rows and says comparison has not run.

Later phases, not built yet:

- Phase 2: Figma OAuth and REST export in a server-only module. Tokens stay on the server.
- Phase 3: a Playwright capture module on the Node worker, with font and image waits, timeouts, and the same URL guard. It must not run in client code and must not claim localization scans.
- Phase 4: screenshot and geometry comparison, with tolerances for rendering and dynamic regions.
- Phase 5: AI vision explanations limited to regions the comparison engine produced, validated before they are stored.
- Phase 6: side-by-side screenshots, highlighted regions, severity, confidence, selectors, suggested fixes, issue status, and CSV or PDF reports.

## Not in this MVP

Billing, outbound email for development accounts, a durable external queue, and multi-instance rate limits are intentionally absent. The worker loop is the place to replace polling with a queue later.
