# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Kotivalo ("Valoa vuokranantajan arkeen", roughly "light for a landlord's everyday work") is a mobile-first app for Finnish private landlords with 1–10 rental flats, often co-owned. It tracks flats, tenancies, income, expenses and receipts, and produces each owner's tax return figures (Finnish form 7H). MIT licensed.

`CONCEPT.md` is the source of truth for the product, the domain rules, the chosen stack and the data model draft. Read it before designing or changing features. The UI design (logo, splash and 13 phone screens, 390 × 844) is on the [Design canvas](https://claude.ai/artifact/DGX1pDjibhPqZjLUjm8jTb); read it with the Artifact tool, not WebFetch. Where the canvas and CONCEPT.md disagree, CONCEPT.md wins and the gap should be raised.

## Current state

What is built, feature by feature with its files and functions, is in `docs/agents/current-state.md`. Read the part about a feature before changing it, and update it in the commit that changes what it describes. The user guide (`docs/guide/`, "Specs and tests") is deployed to `ohje.kotivalo.app` and the developer reference (`docs/developer/`, generated from the code by `pnpm docs:generate`) to `dev.kotivalo.app`. Don't invent commands that aren't listed below; add them here as each tool lands, including how to run a single Vitest test and a single Playwright test.

## Commands

Package manager is **pnpm** (pinned in `package.json` via `packageManager`; enable with `corepack enable`). Node 24+.

- `pnpm dev`: dev server on http://localhost:3000, running server code in workerd through the Cloudflare Vite plugin
- `pnpm build`: production build into `dist/`
- `pnpm preview`: build, then serve the built Worker locally
- `pnpm check:changed`: the local check for a piece of work: at the same time ESLint on the changed files, all types, and the Vitest tests that changed or sit beside a changed file (for `messages/` and `i18n/`, the message and term bank tests). By default the uncommitted changes, new files included; `--since <ref>` adds the commits after `<ref>`. One line per check, and the output of those that failed (`scripts/check-changed.ts`). Everything else is CI's: the whole lint, every test, Knip, traceability, Playwright
- `pnpm typecheck`: `tsc --noEmit`, incremental (the previous run's state is in `node_modules/.cache/`)
- `pnpm lint` / `pnpm lint:fix`: ESLint (typed rules, React, TanStack Router, import boundaries, no hard-coded UI text, translation keys in alphabetical order)
- `pnpm knip`: Knip, unused files, dependencies and exports across the three workspaces (`knip.json`; an export used only inside its own file is fine). A new kind of entry file (a config that loads files by glob, a script run by path) goes in `knip.json`; an export lands in the commit that first uses it. CI runs it in the `lint` job
- `pnpm test`: all Vitest projects once; `pnpm test:watch` for watch mode
  - one file: `pnpm test src/router.test.ts`
  - one test by name: `pnpm test -t "registers the home route"`
  - one project: `pnpm test --project unit` (or `component`, `workers`)
- `pnpm test:coverage`: all Vitest projects with an Istanbul coverage report in `coverage/` (gitignored; `coverage/index.html`), the three projects in one report over `src/`, generated code and tests left out. Istanbul, not V8, because the Workers project runs in workerd, which has no `node:inspector`. It fails under the floor in `vitest.config.ts` (`thresholds`), set just below the current level: raise it as coverage grows, lower it only with a reason. CI's `test` job runs it, writes a table per area to the job summary (`scripts/coverage-summary.ts`) and uploads the HTML report as the `coverage-report` artifact
- `pnpm test:e2e`: Playwright tests in `e2e/` (builds the app and serves it with `vite preview` on port 4173, or reuses a server already running there); `pnpm test:e2e:ui` for the UI mode
  - one file: `pnpm test:e2e e2e/home.spec.ts`
  - one test by name: `pnpm test:e2e -g "shows the app name"`
  - one project: `pnpm test:e2e --project desktop` (the wide-screen tests in `e2e/wide-screen.spec.ts`) or `--project mobile`
  - e2e helpers are in `e2e/support/`, listed in its `README.md` (signing in, adding a flat, a tenant, an entry, the test hooks, the axe scan, …): read it before writing a Playwright test, and add a new helper there. `waitForHydration(page)` before submitting a form on a freshly loaded page, or the browser submits it without the app
  - first time on a machine: `pnpm exec playwright install chromium`
- `pnpm guide:check` (`--json`): the user guide's drift check: each page's requirement hashes against the specs in every language, and the requirements no page cites (`docs/guide/not-in-guide.json` lists the ones left out with a reason); the pairing check (every Finnish page has its `sv/` and `en/` page, no translation lacks a Finnish page, and a translation cites the same requirements); each page's `<Ui>` keys against its own language's messages; and the avoided-words check (no word from a term bank `avoid` list in the page's language, frontmatter and `<Ui>`/`<Shot>` tags left out). Reads files only; runs in CI's `traceability` job
- `pnpm docs:generate`: writes the developer reference's pages from the code into `docs/developer/src/content/docs/reference/` and `specs/`, and copies `coverage/` (from `pnpm test:coverage`, if run) to `docs/developer/public/coverage/`, all gitignored. The specs pages list the tests with Vitest and Playwright without running them (`scripts/traceability/tests.ts`)
- `pnpm docs:dev` / `pnpm docs:build`: the developer reference's Starlight site (`docs/developer/`, its own workspace package, Mermaid diagrams drawn in the browser by `astro-mermaid`); run `pnpm docs:generate` first
- `pnpm guide:hash [spec]`: the frontmatter entries (spec, name, hash) for a spec's requirements, for a guide page
- `pnpm guide:capture`: builds the app and runs the guide's capture (`docs/guide/playwright.config.ts`): it runs in three languages, Finnish, Swedish and English: for each, a demo project (`demo-fi`, `demo-sv`, `demo-en`) fills in a pair of demo accounts of its own through the app's forms with the e2e helpers and switches them to the language, then each `docs/guide/capture/*.capture.ts` walks a page's steps in that language and saves screenshots with `shot(page, '<id>')` to `docs/guide/src/assets/shots/<language>/` (gitignored). The scripts find buttons and fields by message key with `ui('<key>')` (`capture/ui.ts`), never by text, and type dates with `typedDate()`. `GUIDE_DEMO_TAG=<n>` gives a run demo accounts of its own, and a rerun with the same tag reuses their saved sessions (`docs/guide/.auth/<language>/`, gitignored). The demo data's dates follow the month it was filled in, so it is reused only in that month (`docs/guide/.auth/filled.json`); in another month the run stops before signing in and names a fresh `GUIDE_DEMO_TAG`
  - **Start each session's captures with a fresh tag**: `GUIDE_DEMO_TAG=$(date +%m%d%H%M) pnpm guide:capture <file>`, and keep that tag for the session's reruns; never run it without one. Filling in new demo accounts takes about 15 s a language, so one page's capture takes 1–2 minutes and all of them about 5. Old demo accounts hang after a `TERMS_VERSION` bump: the setup waits on `/accept-terms` until its 10-minute timeout, once per language
  - Write its output to a file, not through `| tail`, which shows nothing until the end. No `✓` for `demo-fi` within 2 minutes means it hangs: stop it and read `test-results/guide/*/error-context.md`
- `pnpm guide:dev` / `pnpm guide:build`: the guide's Starlight site (`docs/guide/`, its own workspace package so Astro stays out of the app's dependencies); `GUIDE_STRICT=1` makes a missing screenshot an error, as in CI
- `pnpm check:traceability`: checks that every OpenSpec scenario in the main specs has a test and every requirement has a Playwright test or a recorded reason; active changes are reported as pending (see "Specs and tests")
- `pnpm check:worker-size`: the production Worker's compressed size against its budget (`BUDGET_KIB` in `scripts/ci/worker-size.ts`; the Workers Free limit is 3 MB) and its largest modules, from a dry-run deploy; run `CLOUDFLARE_ENV=production pnpm build` first. CI's `typecheck` job runs both. A library only the browser needs is loaded through `createClientOnlyFn(() => import(…))`, which keeps it out of the Worker's bundle (`PdfButton.tsx`)
- `pnpm terms:report`: how sure the term bank is of its translations: terms per status and language, then every term not yet verified (the list for a fluent speaker to check)
- `pnpm format` / `pnpm format:check`: Prettier (no semicolons, single quotes, trailing commas)
- `pnpm db:generate`: generate a SQL migration in `migrations/` from changes to `src/server/db/schema.ts` (drizzle-kit). Commit it; never edit an applied migration
- `pnpm db:migrate:local`: apply migrations to the local D1 database (`.wrangler/state`, shared with `pnpm dev`). Vitest Workers tests apply them to their own database automatically
- `pnpm i18n:compile`: compile `messages/*.json` into `src/paraglide/` (typed message functions). Runs on `pnpm install`, and `dev`, `build` and Vitest recompile on their own; run it by hand only if `tsc` or ESLint can't find `#/paraglide/*`
- `pnpm screenshots:generate`: builds the app and takes the install dialog's screenshots (`docs/guide/playwright.manifest.config.ts`, `capture/manifest.screens.ts`) with the guide's demo accounts into `public/screenshots/`; same demo setup and `GUIDE_DEMO_TAG` as `pnpm guide:capture`, but it never touches the guide's shots. Commit the PNGs; run it when the flats list, a flat's details, the Tenancy page, the year summary or the desktop layout change look
- `pnpm icons:generate`: redraw the app icons, favicon, email logo and Open Graph image (`og-image.png`) in `public/` from the logo mark and theme colours (Playwright's Chromium). Commit the output; run it only when the mark or colours change
- `pnpm push:keys`: print a new VAPID key pair for push reminders (`scripts/vapid-keys.ts`): the public key goes in `VAPID_PUBLIC_KEY` in `wrangler.jsonc`, the private key in the production secret `VAPID_PRIVATE_KEY`. Rotating it turns every device's push reminders off, so only if the key leaks
- `pnpm cf-typegen`: regenerate `worker-configuration.d.ts` after changing `wrangler.jsonc` (bindings, compatibility date)
- `pnpm run deploy`: build for the `production` environment and deploy with Wrangler. CI does this after every push to `develop`; by hand it needs `wrangler login` or `CLOUDFLARE_API_TOKEN`
- `pnpm db:migrate:production`: apply migrations to the production D1 database (CI runs it before each deploy)
- `pnpm backup:deploy`: deploy the backup Worker `kotivalo-backup` (`wrangler.backup.jsonc`; CI runs it after the app's deploy with `--var ACCOUNT_ID:…`)
- `node scripts/monitor.ts`: the production monitor, run every hour by `.github/workflows/monitor.yml` (README, "Alerts"): it checks the site, the errors, the scheduled jobs and the database backup, and opens, updates and closes one GitHub issue labelled `alert` per failure. Locally it needs `MONITOR_CLOUDFLARE_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `GITHUB_TOKEN` and `GITHUB_REPOSITORY` and changes real issues, so try it with the workflow's `simulate` input instead. Its tests: `pnpm test scripts/monitor`
- `pnpm funnel`: how far new accounts get, per month of account creation: one aggregate read query against the production database through Wrangler (`scripts/funnel.ts`, the query in `scripts/funnel/query.ts`), printed as a table with counts and percentages; only counts leave the database. Needs `wrangler login` or `CLOUDFLARE_API_TOKEN`; README, "Reading the funnel". Its tests: `pnpm test scripts/funnel` (the query runs against a migrated local D1 in `query.server.test.ts`)
- `pnpm tax-guidance` / `pnpm tax-guidance:check`: read the Tax Administration's guidance the tax help answers from into `src/features/tax-help/guidance/text.json` (`scripts/tax-guidance.ts`, parsing in `scripts/tax-help/guidance.ts`; the sections used are in `guidance/catalogue.ts`, found by their page and heading), or only compare and name the sections that changed (the weekly workflow `tax-guidance.yml`; README, "Tax help"). Its tests: `pnpm test scripts/tax-help`
- `pnpm tax-help:evaluate`: runs the questions of `scripts/tax-help/questions.ts` through the tax help with the real Mistral models and prints each answer with its picked sections and quotes (`scripts/tax-help/evaluate.ts`, run by Vitest through `scripts/tax-help/vitest.config.ts`, not part of `pnpm test`). Costs money: it needs `MISTRAL_API_KEY`, prints the estimate and runs only with `EVAL_CONFIRM=yes` (`EVAL_RUNS`, `EVAL_ONLY`, `EVAL_PARALLEL`); ask the user before a run. README, "Tax help"
- `pnpm backup:order-dump <dump.sql> <ordered.sql>`: put a D1 dump in an order that restores (every `CREATE TABLE` first); the restore procedure is in the README, "Backups and restore"

Generated files that are committed: `src/routeTree.gen.ts` (TanStack Router, regenerated by `dev` / `build`; don't edit), `worker-configuration.d.ts` (Wrangler types) and `migrations/` (drizzle-kit). `src/paraglide/` is generated but not committed.

`wrangler.jsonc` enables `nodejs_compat` because TanStack Start needs it. It is a partial polyfill, so the "Workers is not Node" rule below still applies.

## Stack (per CONCEPT.md §5)

TanStack Start (React, SSR, server functions) · MUI · Paraglide JS (i18n) · Cloudflare Workers + D1 (via Drizzle) + R2 · Better Auth · Resend (email) · Vitest + Testing Library · `@cloudflare/vitest-plugin` (Miniflare) · Playwright.

Constraints that are easy to get wrong:

- **Workers is not Node.** Avoid Node-specific dependencies.
- **Free plans first.** Stay on Cloudflare's Workers Free plan and free tiers (D1, R2, Resend) at first. Raise it before choosing anything that needs Workers Paid.
- D1 and R2 are bindings (`env.DB`, etc.) that exist only while a request is being handled, so Better Auth is created **per request**.
- R2 files are private and are served only through the Worker, after an access check. D1 stores only the key and metadata.
  - The context's `storage` is a `FileStorage` (`src/server/files/storage.ts`, R2 in `platform/storage.server.ts`, binding `FILES`). Keys come from `newFileKey('receipts' | 'attachments')`, never from file names.
  - Check every upload with `checkUpload(bytes)` (`src/server/files/upload.ts`): JPEG, PNG, WebP or PDF, recognised by the first bytes, up to 10 MB. Images are redrawn in the browser before upload (resized, EXIF dropped); the Worker does not process them.
  - Request bodies over `MAX_REQUEST_BYTES` (the upload limit plus 64 KB) are refused with 413 in `handleRequest()` (`platform/entry.server.ts`, with `withBodyLimit` from `platform/body.server.ts`) before the app reads them, because a server function parses its FormData whole.
  - Serve a file with `fileResponse()` (`src/server/files/response.ts`) after the access check: it sets the type, a safe `Content-Disposition`, `no-store`, `nosniff` and a sandboxing CSP.
- Email goes through one function, `sendEmail(message)` from the request context, so the provider can be swapped:
  - Build the message with `renderEmail()` (`src/server/email/layout.ts`): the logo and tagline at the top, heading, paragraphs, codes (`{ code }`, shown large) and an optional button, as HTML and plain text, escaped. It needs the app's origin (`appUrl`, from the request) for the logo, `public/email/logo.png`, a PNG because email clients show neither SVG nor web fonts; `pnpm icons:generate` draws it. Feature templates pass their own Paraglide messages rendered with `{ locale }` for the recipient, not the current request's language.
  - Providers are in `platform/mailer.server.ts`, chosen by `EMAIL_TRANSPORT` in `wrangler.jsonc`: `off` (the demo; a send fails), `capture` (default; keeps messages in memory and logs them, so local development, tests and CI never call Resend), `outbox` (staging; keeps the 20 latest messages in its bucket, `outbox/messages.json`, and sends nothing; read them at `GET /api/test/outbox`, a page for a phone, 404 with any other transport) or `resend` (HTTPS API; needs `EMAIL_FROM` on a verified domain and the `RESEND_API_KEY` secret, `.dev.vars` locally).
  - A failed send throws `EmailError` with `failure`: `quota` (Resend free plan: 100 a day, 3,000 a month; not retried), `rate_limited`, `rejected` or `unavailable`. Features decide what the user sees.
  - Workers tests read sent messages with `capturedEmails` from `platform/mailer.server.ts`.

### Cloudflare stays inside `src/server/platform/`

Switching hosts should mean rewriting `src/server/platform/` and the deploy config, not the domain logic, UI or tests.

- Only `src/server/platform/` may import `cloudflare:*`, read bindings and secrets (`env.DB`, R2, the Resend API key) or call D1/R2-specific APIs (`env.DB.prepare`, D1 `batch`, R2 object methods).
- It builds a **per-request context** (`db`, `storage`, `mailer`, `auth`, `seal`, …) that the rest of the app receives; nothing else reaches for `env`.
- The rest of the app depends on portable interfaces: the Drizzle `db` instance, a `FileStorage` interface (`put` / `get` / `delete`), `sendEmail()`.
- D1's lack of interactive transactions is handled by one helper in `platform/`, `atomically(db, [statements])`, not by calling `batch` or `db.transaction()` from features. Build all statements first; there are no reads between the writes. To read whether a guarded write applied by the statement rather than its place in the batch, run it with `atomicBatch()` and read `applied(statement)` (the statement's `.returning()` rows); a period change names its statement in `PeriodChange.appliedBy`. A new guarded write of several statements uses this form; the existing ones that read `atomically()`'s results by index stay as they are.
- **Signing in** goes through the context's `auth` (`Auth` in `src/server/auth/auth.ts`).
  - Better Auth implements it in `platform/auth.server.ts` and may be imported only there (ESLint).
  - Its HTTP handler (`/api/auth/*`) is not mounted. The server functions in `features/authentication/functions.ts` call `auth` and apply the limits: code requests 3 per minute per IP address and 5 per hour per email address (`CODE_REQUEST_LIMITS`).
  - Better Auth's own code email swallows send errors, so the server function creates the code with `createSignInCode()` and emails it itself.
  - Secret: `BETTER_AUTH_SECRET`. The top-level `vars` hold a public development value; production and staging each have their own Worker secret.
- **Push messages** go through one function, `SendPush` (`src/server/push/message.ts`), as email does:
  - `src/server/push/` is portable server code over Web Crypto: `encrypt.ts` (the payload, RFC 8291, checked byte for byte against the RFC's example), `vapid.ts` (the ES256 token, RFC 8292), `services.ts` (`pushServiceOf`: only Google's, Mozilla's, Apple's and Microsoft's push services, so the Worker never requests an address a user chose). The `web-push` npm package needs Node and is not used.
  - The senders are in `platform/push.server.ts`, chosen by `PUSH_TRANSPORT`: `off` (the demo; a send fails), `capture` (default; keeps the plaintext in memory, `capturedPushes` in Workers tests) or `webpush` (production and staging; one VAPID token per push service a run). A failure throws `PushError` with `failure`: `gone` (404, 410: delete the subscription), `rate_limited`, `unavailable`, `rejected`, `unauthorized`.
  - Keys: `VAPID_PUBLIC_KEY` is a var in every environment, each its own, `VAPID_PRIVATE_KEY` a public development value at the top level and a secret in production and on staging (`pnpm push:keys`, README "Push reminders").
  - The test hook `GET /api/test/push?to=<address>` (`platform/test-push.server.ts`) returns the payloads sent to that account's devices; 404 unless `PUSH_TRANSPORT` is `capture`.
- **Payments** go through the context's `billing` (`Billing` in `src/server/billing/billing.ts`), `undefined` when nothing is sold (openspec: plus-subscription; README, "Payments"):
  - `PAYMENTS` picks the provider: `off` (production, until selling opens), `fake` (local, tests, CI: in memory, `platform/billing-fake.server.ts`) or `stripe` (staging, test mode; `platform/billing.server.ts`, over `fetch` with a pinned API version, no SDK). Prices are in `src/lib/plus-price.ts`.
  - The state is always **read from the provider** and saved by `syncSubscription()`, for the webhook (`POST /api/stripe/webhook`) and the returns from its pages alike; an event's content is never trusted. `plus_subscriptions` stays the one answer to "has Plus": no other code reads `plus_billing` for it.
  - A failure throws `BillingError`; the user sees `payment_unavailable`. Never log amounts, names or addresses; the provider's ids are fine.
  - Test hooks: the fake's payment and management pages are `GET /api/test/payments` (404 unless `PAYMENTS` is `fake`), and an `x-test-payments: off` header closes selling for a request, honoured only with the fake. In e2e use `support/payments.ts`.
- **AI** (reading a document or answering a question with a model) goes through the context's `ai` (`Ai` in `src/server/ai/ai.ts`: `readDocument` and `ask`), `undefined` when `AI_PROVIDER` is `off` (openspec: ai-services; README, "Receipt reading"):
  - `AI_PROVIDER` picks the provider: `capture` (local, tests, CI: fixed answers, what it was sent is in `capturedReadings`, `platform/ai.server.ts`), `mistral` (staging and production; OCR over `fetch`, no SDK, secret `MISTRAL_API_KEY`), `stored` (the demo: the stored readings are shown, every call fails) or `off`. Production uses neither `capture` nor `stored`.
  - Mistral is called only at `https://api.eu.mistral.ai`, a constant in `platform/ai.server.ts` and not a setting, with the file inside the request: never its Files API, batch jobs or a preview model, which the organization's zero data retention doesn't cover. A call times out after 20 s, or after the request's own `timeoutMs` (a housing company paper asks for `PAPER_TIMEOUT_MS`, 45 s, because 12 pages took over 20 s), and is not retried; a failure throws `AiError` with `failure`: `rate_limited`, `unavailable`, `rejected`, `unauthorized`, `quota`. The provider logs `ai.call_succeeded` / `ai.call_failed` (feature, model, pages, duration), never the file, the answer or a value read from it.
  - The feature owns the prompt and the answer's schema and checks every value itself; the provider sends a file and a schema.
  - `ask(request)` is a question in words, for the tax help: `POST https://api.eu.mistral.ai/v1/chat/completions` (`MISTRAL_CHAT_URL`, fixed like the OCR address), the model `small` (`mistral-small-2603`) or `large` (`mistral-large-4-0`, `reasoning_effort` low), temperature 0, a strict JSON schema, and **no `prompt_cache_key`**. The request's own `timeoutMs` (10 s to pick sections, 90 s to answer); `content` is read as a string or as parts, of which only `text` counts; a `finish_reason` other than `stop` is `unavailable`. The log lines name the tokens in and out, not pages. The capture's answer is chosen by the header `x-test-question` (`answered` by default, `not_found`, `outside`, `not_tax`, `markup`, `fail`, `cut_off` (the answering call fails), `slow`), honoured only by the capture; what it was asked is in `capturedQuestions`.
  - The capture's answer is chosen by the request's header `x-test-reading` (`receipt` by default, `invoice`, `housing_charge`, `other`, `empty`, `negative`, `future`, `no_category`, `fail`, `slow`, and for a charge invoice `charge_invoice`, `charge_invoice_two_periods`, `charge_invoice_unbalanced`, `charge_invoice_two_financing`, `charge_invoice_no_start`, `charge_notice`, `charge_notice_proposed`, `charge_notice_capitalised`, `financial_statement`, `loan_shares_only`, `minutes` (no date of its own, only the meeting's, and a summary point with a wrong year), `notice_dates` (a notice with two summary points and two dates), `notice_no_date` (a name, no dates, no category), `long_paper` (a 36-page paper: a PDF counts `min(maxPages, 36)` pages)), honoured only by the capture; `capturedReadings` also has the `maxPages` it was asked for.
  - The allowance is shared by every feature that reads documents (`server/ai/allowance.ts`), counted with `consumeLimit(db, key, rule, now, amount)`: pages, not readings, under `ai:user:<id>` and `ai:all`. Tax questions have counters of their own, `ai:questions:user:<id>` (10 a day) and `ai:questions:all` (300), through `countQuestion()`.
- **Sealing** (`seal` in the context, `Seal` in `src/server/seal/seal.ts`, `platform/seal.server.ts`): `seal(purpose, value)` and `open(purpose, text)` make a text the browser can hold and only the server can have made (HMAC-SHA-256, a key derived from `BETTER_AUTH_SECRET` per purpose); it signs, it doesn't encrypt, so put nothing in it the browser may not see. A reading made before its document is saved is held this way (`features/charge-invoice-reading/sealed-reading.ts`, valid 24 hours, bound to user, flat and file hash).
- **The test inbox** `GET /api/test/inbox?to=<address>` (`platform/test-inbox.server.ts`) returns the captured emails for an address, so Playwright can read sign-in codes. The test hooks are open where no email is sent (`testHooksOpen()`: `EMAIL_TRANSPORT` is `capture` or, on staging, `outbox`) and respond 404 otherwise; `src/wrangler-config.test.ts` checks that production uses `resend`. With the hooks open, an `x-test-client-ip` header sets the client IP for the limits, so each test gets its own. Three more test hooks: `POST /api/test/terms-version`, `POST /api/test/plus` (`?email=…&plus=true|false`, `testPlusResponse`, Kotivalo Plus without a payment) and `POST /api/test/reminders` (`?today=<YYYY-MM-DD>&email=…`, `testRemindersResponse`, the route `api/test/reminders.ts`: runs the day's reminders for that one account with no waits and answers the counts).
- **Staging** (`APP_ENVIRONMENT` is `staging`; README, "Staging") has its test hooks open, so only its owner may reach it: Cloudflare Access is in front, and `withAccess()` (`platform/access.server.ts`), the first check in `handleRequest()` (`platform/entry.server.ts`, called by `src/server.ts`), verifies Access's token itself and answers 403 without a valid one. Keep it first. Every response of the Worker there carries `X-Robots-Tag: noindex, nofollow`. Behaviour that differs by environment reads `APP_ENVIRONMENT`, only in `platform/`.
- **The open demo** (`env.demo`, `APP_ENVIRONMENT` `demo`; openspec: public-demo): anyone can open it, so it shares nothing with production, has no secrets, no crons and no outside service. `isDemo()` (`platform/demo.server.ts`) says whether a request runs in it: the demo's deployment, or `x-test-demo: <tag>` where the test hooks are open, with the tag in the two people's addresses (`demoEmail()`). There the context's `db` and `storage` can only be read (`platform/read-only.server.ts`): every other statement and every stored or removed file fails, so no code path is exempt. `db` and `storage` are made on first use, so reading them needs a request.
- **Logging** goes through the context's `log` (`Logger` in `src/server/log/log.ts`; JSON lines through `platform/logger.server.ts`, which Workers Logs indexes field by field).
  - Event names are `<capability>.<what_happened>` in snake_case (`authentication.code_requested`), so a line maps to its spec.
  - Levels: `info` for what happened, `warn` for refused or unusual requests (limits), `error` for failures someone should look at. Every `error` line becomes a Cloudflare Workers Issue (`observability.issues` in `wrangler.jsonc`), and the monitor opens an alert issue for it (README, "Alerts"), so don't use `error` for expected outcomes. Pass an error as the third argument of `log.error()`. The field `source` is the browser's (`/api/log` writes `source: "client"`), and the monitor counts only lines without it as the server's, so server code never logs a field named `source`.
  - How to read the logs in production: README, "Production logs and errors".
  - **What every feature logs:** each data change at `info` once it succeeded (`property.created`, `tenancy.ended`), with ids, not values, and each failure at its level. Don't log reads, page views or session checks. A change to a flat's shared data goes through `recordChange` (`features/change-history/record.server.ts`), not a plain `log.info`, so that it is also recorded in the change history; `recorded.test.ts` fails otherwise, and a change that is not a flat's (the user's own choice, the flat's deletion) is listed in `NOT_RECORDED` with a reason.
  - `LOG_LEVEL` in `wrangler.jsonc` drops lines below it: `debug` locally, `info` in production, because each line counts against the free plan's daily log events. Add `debug` lines only while investigating something.
  - **No personal data in logs:** no email addresses, codes, tokens, names or amounts. Log ids (the user id) or nothing.
  - ESLint forbids `console` in server code; the capture mailer's local email printout is the one exception.
  - Tests use `createCaptureLogger()` and assert on the lines.
  - **Every line of a request carries** `traceId`, `versionId` and `commit` (the deployed git commit, `wrangler deploy --tag`), and `userId` once the session is known. The `userId` is added by `auth.getSession()` and sign-in through `addLogContext()` (`platform/log-context.server.ts`, AsyncLocalStorage), so code never passes these fields itself.
- **Logging in the browser** uses `clientLog` from `src/lib/client-log.ts` (same event names and no-personal-data rule).
  - Errors are sent at once, other lines in batches, and the buffer is flushed with `sendBeacon` when the page is hidden.
  - Uncaught errors, unhandled rejections and render errors (the root route's `errorComponent`) are logged automatically.
  - A connection failure (the request never reached the server: offline, or cancelled by a reload) is not a bug: `clientLog.error` sends it as `warn` with `network: true`, so it raises no alert. `isNetworkError()` (`src/lib/network-error.ts`) recognises it; catch blocks show `failureReason(error)` (`network` or `unexpected`), not `unexpected` directly.
  - The Worker receives them at `POST /api/log` (`platform/client-log.server.ts`) and writes them with `source: "client"`, the page's trace id and the signed-in user's id, taken from the session and never from the request body.
  - The endpoint allows 30 requests a minute per IP address, 16 KB (read with a cap, not whole) and 20 events per request, well-formed event names only, and replaces anything that looks like an email address. The browser's own fields are written with a `client_` prefix, and the logger lets the version and the request's context (trace, user) win over any call's fields, so neither a browser nor a caller can forge them.
  - ESLint forbids `console` in all app code.
- **Tracing** (W3C trace context, `src/lib/trace.ts`):
  - The browser keeps one trace id per page load and sends it as `traceparent` with every server function call (`src/start.ts`, a global function middleware).
  - The server (`platform/request.server.ts`, wrapped around the app in `src/server.ts`) continues that trace or starts one, logs 5xx responses and uncaught errors, and returns the id as `x-trace-id`.
  - Resend emails are tagged `trace_id`, and `email.sent` logs Resend's email id.
  - Cloudflare's automatic tracing (D1, `fetch`) is on in `wrangler.jsonc` (`observability.traces`). Free plan: 200,000 log and trace events a day, kept 7 days.
- Abuse limits (requests per IP address, per email address, …) use `consumeLimit(db, key, { windowSeconds, max })` from `platform/limits.server.ts`: a counter per key in D1, because Worker isolates share no memory. Hash personal data such as email addresses before using them in a key.
- Work that may finish after the response (a push notification to others) goes through the context's `afterResponse(promise)`, over `waitUntil`; the promise catches its own failures. It counts against the same invocation's CPU and D1 limits.
- Server code gets the context from `getRequestContext()` (`platform/context.server.ts`), per request, never at module scope.
- **Installable app (PWA):** `public/manifest.webmanifest` and the icons, linked from `__root.tsx`; the manifest also has a Finnish `description`, `lang` and the screenshots of the richer install dialog (four phone ones and a desktop one at 1280 × 800, in `public/screenshots/`, committed and redrawn with `pnpm screenshots:generate`; `src/manifest.test.ts` checks that each listed size is the PNG's own), and the service worker `public/sw.js`, plain JavaScript served without a build and registered only in a build (`src/lib/service-worker.ts`).
  - The service worker caches only the build's hashed files (`/assets/*`) and the offline page (`/offline`, `src/server/pwa/offline-page.server.ts`, every language in one page, picked in the browser). It never caches pages, server function responses, `/api/*` or files, because they may hold a signed-in user's data. Keep it that way.
  - Offline data and sync are not built; the app needs a connection.
- Scheduled jobs (Cron Triggers): a thin `scheduled` handler in `platform/` that calls a pure function. The app's Worker has two, picked by the cron in `runScheduled()`: `0 3 * * *` runs the daily cleanup of expired sign-in data and then the day's email reminders, `0 10 * * *` the push reminders (`platform/scheduled.server.ts`, the cleanup's plan in `server/db/cleanup.ts`, each job catching its own failure; the reminders come from `features/reminders/daily.server.ts` through the entry, which may use feature server code); a cron goes in both the top level and `env.production` of `wrangler.jsonc`, and the account's Free plan allows 5 (the app uses 2, the backup Worker 2). **Every job logs a completion line at `info` on every run**, also when it had nothing to do (`reminders.run_completed`, `backup.files_backed_up`): the monitor tells a job that didn't run by its missing line, so a new job gets one and an entry in `JOBS` (`scripts/monitor/checks.ts`).
- **Backups** (README, "Backups and restore"): a Worker of its own, `kotivalo-backup` (`src/server/platform/backup/`, `wrangler.backup.jsonc`), so the API token that exports D1 is never in the app's Worker. A daily D1 dump through the export API and an hourly copy of the R2 files into the EU bucket `kotivalo-backups`, kept 30 days (`BACKUP_RETENTION_DAYS`); what a run does is decided by the pure `plan.ts` from bucket listings, within a budget of storage operations because the Free plan allows 50 subrequests a run. A new R2 key prefix or file kind is backed up with no change; a new place that stores data outside D1 and `FILES` needs one.
- Enforced by ESLint `no-restricted-imports` in `eslint.config.js`.

## Code structure

TanStack Start only fixes `src/routes/` (file-based routing). The rest is ours:

```
src/
  routes/                 # TanStack file routes; thin, call into features
  features/<capability>/  # one folder per capability, matching the OpenSpec spec
    <entity>.repository.server.ts   # data access (Drizzle)
    functions.ts                    # createServerFn endpoints used by the UI
    *.tsx                           # components for this capability
  server/platform/        # Cloudflare adapters and the per-request context
  server/email/           # sendEmail types and the email layout
  server/files/           # FileStorage, upload checks, file responses
  server/db/              # Drizzle schema (schema.ts) and column helpers (columns.ts)
  server/auth/            # the Auth interface (Better Auth is behind it in platform/)
  components/             # shared UI components, e.g. form/TextField.tsx
  lib/                    # pure helpers: formatting, domain calculations
```

- The layers and the directions in which they may import each other are a model, `LAYERS` in `scripts/docs/layers.ts`: e.g. `lib/` imports no server code, the server core takes only the `Db` type from the platform, and only the UI uses the MUI theme (`src/theme/`), while the design tokens (`tokens.ts`, `theme-color.ts`) are plain values for the server too. ESLint enforces it (`kotivalo/layers`, `scripts/eslint/layers.ts`, tests in `scripts/eslint-layers.test.ts`; tests are exempt), and the developer reference's Architecture page draws it with the imports and the cycles between features. A new kind of file or a change of direction updates the model.
- Files named `*.server.*` are server-only: TanStack Start's import protection keeps them out of the client bundle. Database and platform code uses this suffix.
- Domain calculations (shares, periods, notice, deposits, year summary) are pure functions in `lib/` or the feature folder, with no database access, so they can be unit-tested without fixtures.

### Signed-in pages

- Pages that need a signed-in user go under the pathless layout `src/routes/_authed.tsx`, e.g. `src/routes/_authed/flats.tsx`. Its `beforeLoad` checks the session with `getSignedInUser()` and redirects to `/sign-in`; the page reads the user with `Route.useRouteContext()`. The checks for a signed-in user (language reset, display name, accepting the terms) are `signedInContext()` (`features/authentication/signed-in-context.ts`), and the layout's frame is `components/SignedInFrame.tsx`.
- The exception is `/` (`src/routes/index.tsx`), a root route outside `_authed`: it renders the public front page for a visitor and, through `signedInContext()` and `SignedInFrame`, the flats list for a signed-in user. Every page is `noindex` (`__root.tsx`) unless its `head` says `index, follow`, as the front page, `/privacy` and `/terms` do; a new public page that should be indexed also goes in the sitemap (`features/front-page/search-engines.ts`).
- The layout's component (`AuthedLayout`) puts the side navigation (`SideNav`, shown by CSS from 900 px) beside the page, except on `/welcome`. Pages don't render it themselves; they render `BottomNav` where the bottom bar belongs, and CSS hides it from 900 px.
- A flat's pages have a layout route, `properties/$propertyId/route.tsx`: from 1200 px (`lg`) `FlatFrame` (`features/properties/`) shows the menu of the flat's pages beside each page that isn't a form. A new route of a flat doesn't compile before it is listed in `flat-pages.ts`, as an item's page or a `form`. A page with the menu uses `FlatPageHeader` (`components/`), whose back button CSS hides from `lg`.
- A signed-in user without a display name is sent to `/welcome?redirect=<path>` from every page under `_authed` until they give one; the name is shown to the people they share flats with. `safeRedirect()` (`src/lib/redirect.ts`) keeps the return path inside the app.
- Server functions that change data check the session themselves (`getRequestContext().auth.getSession()`): the layout protects pages, not endpoints.
- Server functions accept same-origin calls only: `createCsrfMiddleware` in `src/start.ts` answers 403 to a call from another site (`Sec-Fetch-Site`, then `Origin`, then `Referer`). Server routes (`/api/*`) are not covered; each checks what it needs.

### Repositories

- All database access goes through repositories: `features/<capability>/<entity>.repository.server.ts`. Routes, server functions and components never import Drizzle.
- A repository is a factory function that takes `db` and returns its methods: `propertyRepository(db).findForUser(userId, on)`. No interface/implementation split (`PropertyRepository` + `DrizzlePropertyRepository`): tests run against local D1 in Miniflare, so there is nothing to mock.
- Repositories are aggregate-oriented, not one per table: a property is usually read together with its ownership periods and recurring amounts.
- A table that references `properties` (or a child of one) uses `ON DELETE CASCADE`, and goes into the flat deletion cascade test in `property.repository.server.test.ts` (`CHILD_TABLES` and `fill`): deleting a flat relies on the cascade alone.
- Tables land with the OpenSpec change of the feature that needs them, with their migration and repository. Build columns with the helpers in `src/server/db/columns.ts`: `id()` (UUID text), `cents()`, `basisPoints()`, `isoDate()`, `validity()` (`valid_from` / `valid_to`), `instant()` (a point in time as epoch milliseconds, e.g. an expiry; not for calendar dates).
- `drizzle-orm` may be imported only in repositories, the schema (`server/db/`) and `server/platform/` (ESLint rule in `eslint.config.js`). Changing the ORM then touches only those files.
- No database-specific SQL (`sql` templates with SQLite functions such as `strftime` or JSON functions) outside a clearly named helper. Together with integer cents, ISO date strings and integer basis points, this keeps a later SQLite → PostgreSQL move to rewriting the schema and regenerating migrations.

### Tests

Vitest projects are chosen by file name (`vitest.config.ts`):

| File               | Project     | Runs in                                                        |
| ------------------ | ----------- | -------------------------------------------------------------- |
| `*.test.ts`        | `unit`      | Node. Pure functions: domain calculations, formatting          |
| `*.test.tsx`       | `component` | jsdom, with Testing Library and jest-dom matchers              |
| `*.server.test.ts` | `workers`   | workerd via Miniflare, with the bindings from `wrangler.jsonc` |

- Tests sit next to the code they test, also in `src/routes/`: `vite.config.ts` sets `routeFileIgnorePattern` so TanStack Router ignores `*.test.*` files.
- Workers tests import the modules they test directly; the app's real entry only exists after a build, so the pool uses `src/test/worker-entry.ts`. Tests may import `cloudflare:test` and `env` from `cloudflare:workers`; app code may not.
- `@tanstack/react-start/server` works only in a build, so the Workers project aliases it to `src/test/tanstack-start-server.ts`: set the current request with `setTestRequest()` and read cookies with `testCookies()`.
- Workers tests run against a local D1 with every migration in `migrations/` applied (`src/test/apply-migrations.server.ts`). Repository tests use it as is: there is nothing to mock.
- Test files are exempt from the no-hard-coded-text rule.
- Playwright tests live in `e2e/*.spec.ts` and run against the built Worker (`vite preview`, local bindings from `wrangler.jsonc`). Two projects: `mobile` (Chromium at 390 × 844, the size the UI is designed for) runs every spec but `e2e/wide-screen.spec.ts`, and `desktop` (1280 × 800) runs only that one, the wide-screen layout; a tablet scenario sets its own viewport with `test.use`.

## UI and theme

- **Wide screens:** the theme states the breakpoints (`sm` 600, `md` 900, `lg` 1200) and the widths in `theme.layout` (`column: { form: 560, page: 720, list: 1040, wide: 1600 }`, `sideNav: 104`, exported as `layout` from `theme.ts` for components that tests render without a ThemeProvider); read them from there, never as literals. Every page's root is `<Page width="form" | "page" | "list" | "wide">` (`components/Page.tsx`): a column centred from 600 px, with the page's own padding inside it; `wide` is a `page` column below `lg` and 1600 px from `lg`, for the views that fill a computer's screen (#323). Dialogs are at most the form width (`MuiDialog` in the theme). What differs by width is decided by CSS media queries (`sx` breakpoints, `display`), never by `useMediaQuery`, so the server and the browser render the same page.
- **Wording and placement that stay the same across pages** (agreed in the UI review, #109):
  - _Muuta_ starts a new validity period (rent, charges, occupants, fees, ownership); _Muokkaa_ corrects a stored record (a tenancy's details, an entry, a document, the flat). A section link on the flat details page that opens a page of periods is _Muuta_.
  - A dialog's cancel button is _Peru_ (sv _Avbryt_, en _Cancel_). A save button says what it saves (_Tallenna maksu_, _Tallenna muutos_), not a bare _Tallenna_.
  - A page whose main content is a list (entries, documents, a month's payments, usage charges) has its add button fixed at the bottom (`component="footer"`, sticky, full width, 56 px). An add inside a card is an outlined button or a text link in that card.
  - An amount or a count stays with its label: build such parts with a non-breaking space (`\u00a0`), as `charges_month_charge` and `occupants_count` do, and keep a thousands separator in a message non-breaking.
- MUI with Emotion. The theme is in `src/theme/theme.ts`, built from the design canvas; `src/theme/tokens.ts` holds the colors, radii and shadows. Style components through the theme (palette, typography variants, `components` overrides); reach for a token only where the theme has no slot. No hard-coded hex values in components.
- **Colour schemes:** the theme has a light and a dark scheme (`colorSchemes` and `cssVariables` with `colorSchemeSelector: 'data-color-scheme'` in `theme.ts`; the dark values are `darkColors` in `tokens.ts`). The colours are CSS variables, so one server-rendered page serves both. Colours are **palette roles with a value in each scheme**, not brand colours: `text.primary` / `secondary` / `subtle` / `disabled`, `background.default` / `paper`, `primary`, `accent`, `hero.main` / `contrastText` / `muted` / `tint` (the header cards, plum in the light scheme), `tint.yellow` / `lavender` / `green` / `late` / `sand`, `line.card` / `field` / `control` / `divider` / `dashed` / `late` / `yellow` / `switchTrack`, `chart.*` (the categories of the statistics' income and costs), `error.main` / `light` / `border`. In a component use a palette path in `sx` (`bgcolor: 'tint.yellow'`, `borderColor: 'line.card'`) or `theme.vars.palette.*` in a template string; `theme.palette.*` is the light value only. A new colour gets a value in both schemes in `theme.ts` and its text pairs in `theme.test.ts` (4.5:1 for text, 3:1 for icons, form field boundaries and the switch's off track in both schemes; `line.field` is the form field boundary, `line.control` the softer outline of buttons and chips).
- **Colours in components come from the palette roles.** ESLint (`@typescript-eslint/no-restricted-imports` in `eslint.config.js`) refuses `colors` and `darkColors` from `#/theme/tokens` anywhere but `src/theme/`, `server/email/`, `components/pdf/sheet.ts` (the shared drawing of the PDFs) and `server/pwa/offline-page.server.ts` (emails, the PDFs and the offline page have their own CSS). Sizes (`radii`, `shadows`, `fontFamily`) stay importable. Where a colour sits inside a string (`` `1px solid ${roles.line.card}` ``), use `roles` from `src/theme/roles.ts`: the roles as CSS variables, checked against the theme by `roles.test.ts`.
- Palette: `primary` plum, `secondary` lavender, `accent` yellow (custom; `color="accent"` on Button, Fab and Chip), `background.default` cream. Typography: Nunito Variable, weights 700 (body), 800 (labels, buttons), 900 (headings, amounts).
- Text contrast at least 4.5:1 and touch targets at least 44 px (`TOUCH_TARGET`); `src/theme/theme.test.ts` checks the color pairs. Add a pair there when a new text color or surface comes in.
- `__root.tsx` picks the theme for the request's language with `themeFor(getLocale())`, so MUI's own component text is localised (`fiFI`, `svSE`, `enUS`). Date pickers (`@mui/x-date-pickers`) are not installed yet; when the first date input needs one, localise it the same way.
- Nunito is self-hosted from `@fontsource-variable/nunito` (no Google Fonts request).

## Forms and validation

- **Zod schemas** live in the feature (`features/<capability>/schemas.ts`). The form and the server function's `inputValidator` use the same schema.
- **Errors are reason codes, not text:** `z.email({ error: 'email_invalid' })`. Zod's default English messages never reach the UI.
  - Codes are listed in `src/lib/reasons.ts`:
    - `FieldReason`: shown under the field
    - `AlertReason`: shown as an `Alert` with a title
  - `reasonText(reason)` turns a code into Paraglide messages (`reason_<code>`, plus `reason_<code>_title` for alerts).
  - Add a code there and its messages in every language; `messages.test.ts` checks them.
- **Server functions** return `{ ok: true, … } | { ok: false, reason }` for expected failures and throw only on bugs.
- **Forms use TanStack Form.**
  - Bind text inputs with `TextField` from `src/components/form/TextField.tsx`. It shows the field's reason under it once the user has left the field or submitted, sets `aria-invalid` and the description, and disables the field while the form submits.
  - Bind a choice among a few options (room count, contract type) with `ChoiceField` from `src/components/form/ChoiceField.tsx`: toggle buttons with `aria-pressed`, the reason under the group after submitting.
  - Pass a server's field-level reason as `reason`.
  - Numbers people type go through `parseDecimal(text, decimals)` (`src/lib/decimal.ts`; `48,5` and `48.5`) in the schema, and are stored scaled to integers (`tenths()`, `cents()`).

## Domain glossary

The term bank `i18n/terms.json` is the glossary: one entry per domain term, with the Finnish, Swedish and English words, the name used in code, the database and tests (`code`, with `codeNotes` on tables, columns and units) and a definition. Read it before naming domain code or writing messages.

- Code names stay English and follow `code` (`property`, `tenancy`, `share`, `recurringAmount`, `transaction`, …). The English UI copy may use a friendlier word; the bank's `en.term` decides it (`property` is a "flat" in the UI).
- `transaction` means an income or expense entry, not a database transaction.
- Messages follow the bank: when a Finnish message uses a term, the Swedish and English ones use that term's translation, and no message uses a word in a term's `avoid` list. Each term's `match` patterns recognise it in all its inflections; a message that may leave the term out is listed in the language's `except` with the reason. `scripts/terms/usage.test.ts` checks this in `pnpm test`.
- Each language's term has a `status` that says how sure we are, from the sources behind it: `proposed` (no source yet), `derived`, `verified` (an authoritative source, listed in `i18n/sources.json`) or `reviewed` (accepted by a fluent speaker). Tests in `scripts/terms/` check the rules.
- Translate messages and add or change terms with the `translate` skill (`.claude/skills/translate/`). It researches each word in the sources and records them, and every term bank change ends with a review by the `term-critic` agent (`.claude/agents/term-critic.md`), which gets only the diff. A hook in `.claude/settings.json` reminds about the review when `i18n/terms.json` is edited with Edit or Write; edits made otherwise get no reminder.

## Domain rules that shape the code

- **Everything is time-bound.** Rent, charges, financing-charge treatment, ownership shares and tenancies are validity periods (`valid_from` / `valid_to`). Never overwrite them.
- Money is stored as **integer cents**. Dates are ISO `YYYY-MM-DD`. Ownership shares are integers in basis points (5000 = 50.00 %) and add up to exactly 10000. A 0 % share means visibility only.
- Access and ownership are **per flat**. There is no household concept. Former owners keep read access to their own ownership period.
- The year summary is **computed from transactions and periods**, never stored. The calculations (shares, mid-year changes, income-recognised vs. capitalised financing charge, notice periods, deposit returns) should be pure functions with Vitest coverage.
- Ending a tenancy and adding a new tenant are separate actions.
- **Personal data is documented.** A new kind of personal data (a new column, table, file, log field or subprocessor) updates the privacy notice (`features/privacy/content/privacy.*.ts`, `PRIVACY_DATE`) and `docs/privacy/record-of-processing.md`. A change to what users agree to (the terms, a new subprocessor) raises `TERMS_VERSION`, which asks every user to accept again. A limit with a window longer than `LONGEST_LIMIT_WINDOW_SECONDS` raises that too.

## i18n

- Finnish (primary), Swedish and English from day one. Write the Finnish copy first, with the words from the term bank (`i18n/terms.json`, see "Domain glossary"). Translations live in `messages/fi.json`, `sv.json` and `en.json` (Paraglide; project in `project.inlang/`, compiler options in `project.inlang/paraglide.config.ts`). Keys are in alphabetical order (ESLint `jsonc/sort-keys`; `pnpm lint:fix` and the pre-commit hook sort them). Use them as `m.key()` from `#/paraglide/messages.js`; message keys are static (ESLint `paraglide/no-dynamic-message-access`). Paraglide silently falls back to Finnish for a message missing in another language, so `src/messages.test.ts` checks that every language has the same keys and variables and no empty messages.
- **No hard-coded text**: all UI copy, errors and emails come from messages, in the recipient's language. ESLint flags JSX text, string literals in JSX and user-facing attributes (`title`, `aria-label`, `alt`, `placeholder`, …) in `.tsx` files. Strings that are never translated (the brand name) go in `UNTRANSLATED` in `eslint.config.js`.
- **Language resolution**: the server entry `src/server.ts` wraps TanStack Start in Paraglide's middleware, so `getLocale()` and messages follow the request during SSR. Before sign-in the language comes from the `kotivalo_locale` cookie, then the browser language, then Finnish. The browser doesn't work it out again: after the cookie it takes the language of the page the server rendered (`<html lang>`, `src/lib/page-locale.ts`), because `navigator.languages` can differ from `Accept-Language`. Signed-in users get the language stored on their account (`user.locale`): signing in sets the cookie to it, and the signed-in layout puts it back if it drifts and reloads the page (a redirect during SSR), so the page never renders in one language on the server and another in the browser. The stored language changes only by the user's choice: on the account page (`setAccountLanguage`, then a full reload, not Paraglide's `setLocale()`, which sees the new cookie and skips the reload), or from the sign-in page's menu, which remembers the choice for the tab (`src/lib/chosen-locale.ts`, `sessionStorage`) and sends it with the sign-in; the cookie alone never changes an account's language. The language is not part of the URL.
- **Formatting** uses each language as used in Finland: `fi-FI`, `sv-FI`, `en-FI` (`1 234,56 €` and `5.3.2026` in Finnish and Swedish, `€1,234.56` and `05/03/2026` in English). Format amounts, dates and floor areas with `formatMoney(cents)`, `formatDate(iso)` and `formatArea(tenths)` in `src/lib/format.ts`, also when they appear inside a message: pass the formatted string as a parameter. Don't use Paraglide's `number` or `datetime` formatters in messages, because they format with the bare language (`sv` gives Swedish ISO dates, `en` gives US dates). `plural` in messages is fine.

## Specs and tests (OpenSpec)

- Requirements live in OpenSpec, one spec per capability. Changes are made as OpenSpec change proposals, and specs are updated in the same change as the code.
- **Every scenario needs a passing test. Every requirement needs a Playwright test**, unless it can't be tested in a browser. Then Vitest covers it, and the reason is recorded with the requirement.
- Test names trace to the spec: `test.describe('<Requirement>')` with one `test('<Scenario>')` per scenario. Use the same naming in Vitest. CI blocks merges when this mapping is incomplete.
- A requirement that can't be tested in a browser records the reason on its own line in the requirement text: `**No Playwright test:** <reason>`. Its scenarios still need Vitest tests.
- `pnpm check:traceability` (`scripts/check-traceability.ts`) enforces this. It lists tests with `vitest list` and `playwright test --list` without running them. Skipped and todo tests don't count. The scenario test can be in Vitest or Playwright, nested describes are fine, and tests without a spec counterpart (harness and smoke tests) are allowed.
  - The main specs (`openspec/specs/`) block.
  - Active changes in `openspec/changes/` are checked with their delta specs applied, but their gaps are only reported as pending.
  - A main-spec scenario that an active change removes or renames doesn't block, so its test can go in the implementation commit that changes the behaviour.
  - A change whose `tasks.md` is fully checked but not archived blocks.
- **One PR per change, in this commit order:**
  1. The proposal, alone, once the user has reviewed it: `docs(openspec): propose <change>`.
  2. The implementation commits.
  3. `openspec archive <change>` as the last commit (`docs(openspec): archive <change>`). This moves the specs into `openspec/specs/`, where the check blocks.

  Each commit typechecks, lints and passes the tests of what it touches. CI's checks run on the PR's tip (see "Commits within a change").

- **Commits within a change:**
  - Each `## N.` group in `tasks.md` is one commit, so the commit plan is reviewed with the proposal.
  - Each group typechecks, lints and passes the tests of what it touches, and everything it adds is tested in that commit. CI runs on the PR's tip only: a middle commit that turns out to fail a test elsewhere is fixed by a later commit in the same PR, not by reordering, splitting or rewriting commits.
  - Order:
    1. schema and migration
    2. platform and server code
    3. shared patterns (components, helpers)
    4. server functions with Workers tests
    5. UI with Playwright tests
    6. turning the behaviour on (protected routes, navigation)
    7. the archive commit

    Plan the groups so that what already works keeps working between commits: a change that would break an existing test lands together with or after what replaces it. This is for review and `git bisect`; when it would take reordering during implementation, a fix commit is fine.

  - A dependency lands in the commit that first uses it. Docs (CLAUDE.md, `docs/agents/current-state.md`, README) change in the commit that changes what they describe.
  - Size: one commit is reviewable in one sitting, roughly under 500 changed lines, not counting migrations, lockfiles or generated files. This is a guideline for writing `tasks.md`; don't split a group during implementation to meet it.
  - Workflow: `/opsx:apply` runs on its own to the end: commit each group and push it to the change's draft PR without asking, and don't wait for CI between commits. CI has to be green after the last push.
  - **Check little locally; CI is the authority.** Nothing merges past a failing CI, so a failure that only CI finds is fine: it gets a fix commit. Run `pnpm check:changed` once per group, when the group is done and before the commit. While working, run a single test file (`pnpm test <path>`) when you need its answer. Run locally only the Playwright specs the change adds or edits (`pnpm test:e2e e2e/<file>.spec.ts`), once the group's UI is done, not after every edit: each run builds the app. Don't run the whole `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm knip` or `pnpm check:traceability` locally, except to reproduce a failure CI reported. After the last push read CI's result (`gh pr checks`), fix every failure in one go and push once. Don't rerun a check that already passed on the same code.
  - **The user guide:** a change that alters behaviour a user sees updates its guide pages (`docs/guide/src/content/docs/*.mdx` and the capture scripts beside them) with the `generate-user-guides` skill. A page cites the requirements it describes with hashes of their text (`pnpm guide:hash`), and `pnpm guide:check` fails on a stale citation or a requirement that no page covers and `docs/guide/not-in-guide.json` doesn't list. UI names on a page come from the messages (`<Ui key="…" />`), and screenshots are captured by CI, never committed. Locally, run `pnpm guide:check`, and capture a page (`pnpm guide:capture docs/guide/capture/<page>.capture.ts`) only when you wrote or changed its capture script; the `guide` workflow captures every page and builds the site strictly.
- **Review before the archive:** once the last implementation group is pushed, run the `pr-review` skill (`.claude/skills/pr-review/`). It has the `pr-reviewer` agent review the PR without knowing the implementer's reasoning, the `pr-fixer` agent check and fix the findings as `fix(...)` commits, and one re-review of the fixes. Questions and spec decisions go to the user. Then archive.
- **Never start implementing after `/opsx:propose`.** Stop once the spec artifacts are written, and tell the user to run `/clear` before `/opsx:apply`, so the implementation starts from the artifacts in a fresh context.
- **Before implementing a change** (`/opsx:apply`), check `git status`. If the change's artifacts (`openspec/changes/<change>/`) are not committed yet, commit them first as the proposal commit, after the user has reviewed them, so the implementation starts from the agreed version.
- Requirement names must be unique across all specs, because tests are matched by name. Avoid `>` in requirement and scenario names: Vitest joins titles with it.
- `openspec/config.yaml` gives OpenSpec a short project context and per-artifact rules (proposal, specs, design, tasks). It summarises this file and CONCEPT.md, so update it when the rules here change.

## Git and CI

- `develop` is the main branch and the PR target. The `protect-develop` ruleset allows changes only through PRs, rebase merges only.
- Commit messages follow Conventional Commits (`commitlint.config.js`). Rebase merges land every commit as-is, so commitlint checks each commit's message; CI's other checks run on the PR's tip ("Commits within a change").
- Git hooks (Lefthook, `lefthook.yml`) are installed by `pnpm install` through the `prepare` script:
  - `commit-msg`: commitlint
  - `pre-commit`: ESLint `--fix` and Prettier on staged files only (about 3 s, mostly typed ESLint startup), then Gitleaks on the staged changes if `gitleaks` is on the `PATH` (a Go binary from its GitHub releases, not an npm package; skipped without it)
  - There is no `pre-push` hook: CI runs the checks on every push
  - `--no-verify` skips them; CI stays the authority. Under WSL, hooks run only with the Linux-side Git and Node: a Windows-side Git client (Git for Windows, an IDE using it) can't run them and either skips or fails.
- CI (`.github/workflows/ci.yml`) runs on every PR to `develop` and on pushes to it. Jobs: `commitlint` (every commit in the PR; PRs only), `lint` (ESLint, Prettier and Knip), `typecheck`, `test` (all Vitest projects, with coverage), `traceability` (spec-to-test check), `secrets` (Gitleaks over the whole history, the binary pinned by version and checksum in the job; a checked false positive goes in `.gitleaksignore` by fingerprint or gets a `gitleaks:allow` comment on its line) and `e2e` (Playwright, in four shards `e2e (n/4)` of job `e2e-shard`; the job `e2e` passes only when every shard passed, so the ruleset and the deploy name it alone). All seven are required status checks, and the branch must be up to date with `develop` before merging. Renaming a job means updating the ruleset. CodeQL (GitHub's default setup, JavaScript/TypeScript and Actions, not a workflow in the repository) also gates merges through the ruleset's code scanning rule: a PR that adds an alert of high or critical security severity, or an error, can't merge; alerts already on `develop` don't block. Its alerts are on the repository's Security tab, Code scanning.
- Shared job setup (pnpm, Node, install) is in `.github/actions/setup`. Actions are pinned to commit SHAs with the version in a comment.
- **Dependency updates** come from Renovate (`.github/renovate.json5`, the Renovate GitHub App): one PR a week, any time on Monday in Finland (a whole day, because the hosted app runs at irregular times), for all minor and patch updates of pnpm packages and actions, a PR of its own for each major, weekly lockfile maintenance, and security fixes at once. A release must be 3 days old first (not for security fixes). Node and `@types/node` stay on 24. Commits are `chore(deps): …`. Nothing merges automatically, because every merge deploys to production: a PR merges by hand once CI is green and, for a major, after reading its changelog. The Dependency Dashboard issue lists what is pending.
- **pnpm's own supply-chain checks** (`pnpm-workspace.yaml`) cover every install, also a `pnpm add` by hand: `minimumReleaseAge` (3 days, strict: an urgent security fix younger than that goes in `minimumReleaseAgeExclude` by name and version) and `trustPolicy: no-downgrade` (a version published with weaker provenance than an earlier one is refused; a checked exception goes in `trustPolicyExclude` by name and version with a reason). A failed `pnpm install` with `ERR_PNPM_TRUST_DOWNGRADE` is a finding to look at, not to exclude blindly.
- The `guide` and `developer-docs` workflows build and, on `develop`, deploy the two documentation sites. They are path-filtered and not required checks.
- The `monitor` workflow (`.github/workflows/monitor.yml`) runs the production monitor every hour at :17 and by hand (`simulate`), with the repository secret `MONITOR_CLOUDFLARE_TOKEN` (read-only: Workers Observability, and items of `kotivalo-backups`) and `issues: write`. Not a required check; its failed run is the alert email (README, "Alerts").
- The `staging` workflow (`.github/workflows/staging.yml`; README, "Staging") deploys a pull request to `staging.kotivalo.app` on every push once it is ready for review, and any branch by hand; not a draft, Renovate or a fork (`scripts/staging/decide.ts`). Not a required check. It fills in the guide's demo accounts locally (`demo-fi`, `demo-sv`, `demo-en`), then drops staging's tables and imports them, so staging's schema is the branch's own migrations and nothing entered there survives a deploy. Demo data of more rows than `SEED_ROW_BUDGET` stops it. `CLOUDFLARE_STAGING_TOKEN` (GitHub environment `staging`) goes only to the steps of its last job that call Cloudflare (`scripts/ci/workflows.test.ts`): never give it to an install, a build or a run of the app.
- When e2e fails, the Playwright report and traces are uploaded as the `playwright-report-<shard>` artifact of each failed shard.
- Playwright tests that passed only on a retry in CI are listed in the shard's job summary (`scripts/ci/flaky-reporter.ts`). Every `actions/checkout` sets `persist-credentials: false` (`scripts/ci/workflows.test.ts`).
- **Deploy**: the `deploy` job runs after every push to `develop` once all checks pass: `pnpm db:migrate:production`, then `pnpm run deploy`, then the smoke test (`scripts/smoke-test.ts`), then `pnpm backup:deploy`. The smoke test waits until `/`, `/sign-in` and `/offline` answer 200 from the deployed commit (the `x-app-commit` response header). If the new version answers with errors, the job rolls back to the version it read before the deploy (`scripts/roll-back.ts`, retried and checked); if the test can't tell (no connection, a bot check), the job only fails. It also checks that `www.kotivalo.app` redirects permanently (301 or 308) to `kotivalo.app`, a redirect rule in the Cloudflare zone and not in this repository, and only warns when it doesn't: without it `www.` would serve an indexable copy of the front page. One deploy runs at a time. It uses the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` and the GitHub environment `production`.
- **Environments** (`wrangler.jsonc`): the top level is local development and tests; `env.production` is the deployed Worker `kotivalo`, with its own D1 database and R2 bucket in the EU jurisdiction; `env.staging` is `kotivalo-staging`, with everything of its own and no crons; `env.demo` is `kotivalo-demo`, the open demo, with its own database and bucket, no secrets and no crons. A build picks its environment with `CLOUDFLARE_ENV`; without it the build is named `kotivalo`, so never deploy one made that way. An environment inherits no bindings or vars, so a new binding or var goes in all four places. Production secrets are set with `wrangler secret put <NAME> --env production`, and their names are listed in `secrets.required` of `env.production`: a deploy fails when one is missing. A new secret goes on that list and is set before the merge, on staging too (`--env staging`) if staging needs it.
- **Migrations run before the new code is live**, so a migration must keep the previous version working: add columns and tables, and rename or drop only in a later deploy. The smoke test's rollback relies on it too. `scripts/migrations/breaking.test.ts` fails on a `DROP`, a `RENAME` or a table rebuild (`__new_`) in a new migration; when it is safe, write why above the statement: `-- breaking-ok: <reason>`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `oskkos/kotivalo`, used through `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. The glossary is the term bank `i18n/terms.json` and decisions are in `CONCEPT.md` and OpenSpec; there is no `GLOSSARY.md` or `docs/adr/`. See `docs/agents/domain.md`.
