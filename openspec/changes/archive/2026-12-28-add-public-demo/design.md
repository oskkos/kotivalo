## Context

Staging (`env.staging`, `.github/workflows/staging.yml`, `scripts/staging/`) already fills in the guide's demo accounts through the app's forms, exports the local database, resets the remote one and deploys. It is closed: Cloudflare Access is in front, because its test hooks are open. The demo needs the same pipeline and the opposite of the access.

What the app does today that the demo has to change:
- 94 server functions use `POST`; all but one change data or call an outside service. `getPushDevice` only reads.
- Reading the session through Better Auth can write (it refreshes sessions), and `consumeLimit()` writes a row a request, also for `POST /api/log`.
- Almost every `catch` in the UI goes through `failureReason(error)` and `ReasonAlert`. The exceptions that matter are the two reading hooks (`useReceiptReading`, `usePaperReading`), which show "the reading failed".
- `__root.tsx` keeps `getDeployment()`'s answer in a module variable, on the server too.

## Goals / Non-Goals

**Goals:**
- Nothing a visitor does can change what the next one sees, by construction rather than by a list of functions.
- The demo runs the same code as production, so it needs no upkeep of its own when a feature is added.
- The demo can be tested with Playwright on the ordinary local build.

**Non-Goals:**
- Saving changes, for one visitor or for all. Reconsider if many try to save and few sign up (#333).
- Carrying the front page's chosen language to the demo's address. The demo has the language menu, and the browser's language is right for most.
- A script for the counts. Workers Logs' query is enough at first.

## Decisions

### 1. One question, `isDemo()`, answered in `platform/`
`platform/demo.server.ts` answers whether this request runs in the demo: `APP_ENVIRONMENT` is `demo`, or the test hooks are open and the request carries `x-test-demo: <tag>`. The tag goes into the two addresses (`annika.demo<tag>@example.com`), so each Playwright test has people of its own, and the real demo has an empty tag. This follows `x-test-payments`. With `EMAIL_TRANSPORT` `off` the hooks are closed, so the header does nothing in the demo or in production.

`getDeployment()` returns `demo` as the environment, and components ask a small hook over the root route's data. `knownDeployment` in `__root.tsx` is kept in the browser only: on the server one request's answer must not become another's.

*Alternative:* a separate demo build with its own Playwright web server. Slower in CI (another build and port), and it would test another build than production's.

### 2. Read-only bindings are the guarantee, the refusal is the manners
- **Guarantee:** in the demo `createDb()` gets a wrapped D1 whose `prepare()` throws unless the statement is a read, and `createR2Storage()` gets a bucket whose `put` and `delete` throw. A statement is a read when it starts with `select`, or with `with` and contains no `insert`, `update`, `delete` or `replace` keyword outside quotes. `exec()` always throws, and `batch()` takes only statements that `prepare()` made. Drizzle sends values as parameters, so what a user typed is never in the text.
- **Manners:** a global server-side function middleware in `src/start.ts` refuses every `POST` function but those in `READS_WITH_POST` (`getPushDevice`), before its validators and handler, and logs the count. It knows the function's name (`serverFnMeta.name`).

A new function is refused with no list to update, and one that writes with `GET` fails at the binding. A test reads the `functions.ts` files and checks that every name in `READS_WITH_POST` exists.

*Alternative:* refusing `POST` in `handleRequest()`. It sees only a hashed function id, so the counts couldn't name what was tried, and it says nothing of `GET`.

### 3. The refusal travels as a thrown 403 response
The middleware throws a `Response` with status 403 and the header `x-demo-refused: change | ai`. TanStack Start passes a thrown `Response` to the caller, which rejects with it. A thrown `Error` would become a 500, which `handleTraced()` logs as an error.

In the browser `failureReason(error)` recognises it (`demo_read_only` or `demo_no_ai`), so every form shows it with no change of its own. `clientLog.error()` drops it, as it already softens network errors. `ReasonAlert` shows these two as `info` with the link. The two reading hooks and the tax help get the reason through as well. The AI functions are `readReceipt`, `readPaper`, `readChargeInvoice`, `rereadChargeInvoice` and `askTaxQuestion`.

### 4. A role is a cookie, not a session
In the demo the context's `auth` is a small `Auth` of our own (`platform/demo-auth.server.ts`): `getSession()` reads the cookie `kotivalo_demo` (`annika` or `oskari`), finds the user by address and returns them; every other method throws. The cookie is not signed: anyone may be either person. So the demo needs no secret and writes no session.

- `locale` is the request's language and `colorScheme` the cookie's, not the account's. The signed-in checks then work unchanged, and nothing is "put back".
- `POST /api/demo/role`, sent by a plain HTML form, sets the cookie (session, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`) and answers 303 to `/`. It works before hydration, and crawlers don't send it. Another site could make a visitor change role, which harms nobody.
- `/`, `/sign-in` and `_authed` send a visitor without a role to `/demo`.

*Alternative:* real sessions made by the server. They write a row per visitor and need the session secret.

### 5. Language and appearance on the account page
In the demo the two choices set the same cookies in the browser and skip the server function: `setLocale()`, and the appearance cookie with `applyColorScheme()`. Refusing them would be odd, since they are not data.

### 6. `AI_PROVIDER` `stored`
With `off` the reading cards are hidden, also for readings already stored, so the demo wouldn't show what Plus does with papers. `stored` gives the features an `Ai` whose calls throw `AiError('unavailable')`. The refusal of decision 2 comes first, so they are not reached. `capture` is not used in a deployment: it would answer a visitor's own paper with a made-up reading.

### 7. The demo's data has its own setup
`fillInDemoData()` and the sign-in part move out of `docs/guide/capture/demo.setup.ts` into a shared module, and `public-demo.setup.ts` with its own config (`docs/guide/playwright.demo.config.ts`, `pnpm demo:fill`) builds on it: the addresses of decision 1, Plus for Annika only, the third flat `Esimerkkikatu 5 A 6`, Oskari's `Kuusikuja 3 B 12` and more entries. The guide's accounts and screenshots don't change.

- **One pair for all languages**, a third of the rows and one set of data to keep good. Notes stay in Finnish, as they would in a landlord's own data.
- **Sample papers** are printed to PDF by the setup's Chromium from small HTML templates, each marked _Esimerkki_. The guide's `pdfFile()` has no pages, which is no use to someone who opens it.
- **The stored reading** is made while filling in, with the local `capture` provider. `Esimerkkikatu 5 A 6` is the flat its fixed charge invoice is about, and the sample paper is written to match that answer.
- The setup checks the spec's data scenarios before the export.

### 8. The staging scripts get a second target
`scripts/staging/` takes the target (`staging` or `demo`) and looks up its database, bucket and build name in one table; production has no entry. The reset keeps its order: check the target, the build and the row budget, then drop, then import. The smoke test skips its `www` check for an origin other than production's.

`demo.yml` is a workflow of its own: `seed` (no secrets) and `deploy` (GitHub environment `demo`, limited to `develop`). It runs at `17 1 * * *` UTC, 03:17 or 04:17 in Finland, so the data's month is the same in UTC and in Finland. It ends with the smoke test.

*Alternative:* a shared reusable workflow. The two differ in trigger, commit, concurrency and projects, and staging's token rules are easier to check in one readable file each.

### 9. The request limit is a Workers binding
`env.demo` has a rate limiting binding (`ratelimits`, 120 a minute, key: the client's IP address), checked in `handleRequest()` after the trace. `consumeLimit()` can't be used, as it writes to D1. Cloudflare's own rate limiting rule would stop requests before the Worker, but the Free plan has one rule per zone and it can only match a path, not a host (docs read 2026-12-27), so it would hit `kotivalo.app` too.

### 10. Less logging in the demo
The demo's Worker turns traces and invocation logs off and keeps `LOG_LEVEL` `info`, since log events are shared with production. The monitor doesn't watch the demo. A failed nightly run is reported by GitHub's own email.

## Risks / Trade-offs

- **[The Free plan's 100,000 requests a day are the account's: when they run out, production answers with an error too]** → The limit of decision 9 spares D1 and CPU, but a refused request still counts, and many addresses pass it. Anyone can already do the same to `kotivalo.app`'s front page, so the demo adds little new, only traffic. If it happens: remove the custom domain `demo.kotivalo.app` from the Worker in the dashboard (README). Workers Paid removes the limit.
- **[D1's daily 5 million rows read are shared]** → The demo has a few hundred rows, and a page reads a small part of them.
- **[The deploy token can change production's database]** → Cloudflare has no right to a single D1 database. As with staging: only the steps that call Cloudflare get it, and here only runs from `develop`.
- **[A failed night leaves the demo half reset]** → The job fails and GitHub sends an email; rerunning starts over. For about a minute a night the demo may answer with errors.
- **[The rate limiting binding may not be on the Free plan]** → The docs don't say. The first deploy tells (tasks 8.2). Without it the demo goes out without a limit only if the user accepts that.
- **[The capture's charge invoice is for 2027]** → The sample paper and its stored reading look dated from 2028. Change the capture's dates then.
- **[GitHub stops scheduled workflows after 60 days without activity in the repository]** → It sends an email first. The data's month would then go stale.
- **[A visitor types real data into the demo]** → It is sent to the server and refused, never stored or logged. `/demo` says that nothing is saved.

## Migration Plan

1. The owner makes the database, the bucket, the token and the GitHub environment (tasks 8.1).
2. The first deploy runs from the branch before the merge, by a temporary `push` trigger for the branch in `demo.yml` and a temporary branch rule in the environment. Both are removed before the archive. So the front page's button never points to nothing.
3. The merge deploys the front page's button to production.

Rollback: revert the button first, then remove the custom domain. Production's data and schema are untouched.

## Open Questions

- Whether the rate limiting binding works on the Free plan: it does (first deploy, 2026-12-27). 400 requests over one connection in 49 s got 263 answers of 429. The count lags, so a burst of 220 over many connections all got through: the limit stops steady use, not a short burst.
- The row count of the demo's data against `SEED_ROW_BUDGET` (700; the guide's three pairs have about 320): 257 when measured in tasks 6.4, and two rent payments with their history rows were added after.
