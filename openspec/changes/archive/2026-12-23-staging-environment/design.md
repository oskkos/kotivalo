## Context

Kotivalo has two environments: the top level of `wrangler.jsonc` (local development and tests, `capture` email and push, test hooks open) and `env.production` (deployed by CI after every push to `develop`). There is nothing in between, so a change is first seen on a phone in production (#264). The user guide's capture already fills a realistic pair of demo accounts per language through the app's own forms (`docs/guide/capture/demo.setup.ts`), against a local build, and its dates follow today's date.

Constraints: Workers Free and the free tiers. D1's daily row limits, R2's operations and the Workers requests are per account, so staging shares them with production. The account's Free plan allows 5 Cron Triggers and 4 are used. Cloudflare stays inside `src/server/platform/`. The repository is public, so GitHub Actions minutes cost nothing, but a pull request's workflow runs the PR's code.

## Goals / Non-Goals

**Goals:**
- A push to a non-draft PR is on `staging.kotivalo.app` a few minutes later, with realistic data, and can be tried on a phone.
- Staging can never touch production's data, email or push subscriptions, and only the owner can reach it.
- Staging never needs repairing by hand: every deploy starts it over.

**Non-Goals:**
- One staging per PR, or a staging for `develop`.
- Keeping data entered on staging across deploys.
- Testing a migration against existing data: staging is rebuilt from the branch's migrations each time, so a migration's effect on old rows is still first seen in production, as now.
- Real email from staging, or Stripe.
- Making the guide's capture run against staging.

## Decisions

### 1. One Wrangler environment `staging`, named by a var

`env.staging` in `wrangler.jsonc`: Worker `kotivalo-staging`, custom domain `staging.kotivalo.app` (Wrangler creates the record and certificate, as for production), `workers_dev: false`, `preview_urls: false`, D1 `kotivalo-staging` and R2 `kotivalo-staging-files`, both EU jurisdiction like production, `triggers.crons: []` written out, `observability` and Issues on, `LOG_LEVEL` `info`. A new var `APP_ENVIRONMENT` (`local` | `staging` | `production`) in every environment is what the code reads to decide the staging-only behaviour (the Access check, the band, the robots header). The transports stay their own vars.

Staging's Issues and logs are those of `kotivalo-staging`; the monitor filters by script name (`WORKERS` in `scripts/monitor/checks.ts` is `kotivalo` and `kotivalo-backup`), so staging's errors raise no production alert. The backup Worker backs up production only.

*Alternatives:* deriving staging from the transports (`outbox` means staging) ties unrelated things together; Workers preview URLs (`wrangler versions upload`) share production's bindings (#264).

### 2. When it deploys: a pure decision, then the workflow

`.github/workflows/staging.yml` runs on `pull_request` (`opened`, `synchronize`, `reopened`, `ready_for_review`) to `develop` and on `workflow_dispatch`. Its first job runs `scripts/staging/decide.ts` over the event (`GITHUB_EVENT_PATH`): deploy or not, the reason, the commit and the label (`PR #297` or the branch name). The rule (draft, `renovate[bot]`, a fork) is a pure function with unit tests, because a condition in YAML can't be tested. `concurrency: { group: staging, cancel-in-progress: true }`: the latest push wins. A run that will not deploy (a draft, Renovate, a fork) gets a group of its own, so it doesn't cancel another pull request's deploy. A cancelled deploy can leave staging half-imported; the next deploy starts it over anyway (decision 4). The workflow is not a required check: it is path-insensitive but skipped for drafts, and a required check that skips would block merges.

The deploy job uses `environment: { name: staging, url: https://staging.kotivalo.app }`, so GitHub shows "deployed to staging" with a link on the PR.

*Why non-draft only:* `/opsx:apply` pushes each group to a draft PR. Deploying those would wipe staging under someone trying it, every few minutes, and spend D1 writes for nothing. `workflow_dispatch` covers trying a draft on purpose.

### 3. The demo data is filled locally in CI, then shipped

The seed job builds the app at the PR's commit and runs only the guide's demo projects (`playwright test -c docs/guide/playwright.config.ts --project demo-fi --project demo-sv --project demo-en`) against a fresh local D1, then exports it (`wrangler d1 export DB --local`) and orders it (`orderDump`, `scripts/backup/order-dump.ts`, as a restore does).

*Alternative considered:* running `demo.setup.ts` against staging itself. It reads sign-in codes from the test inbox, which with `capture` lives in one isolate's memory (a later request may reach another isolate), it would have to pass Access with a service token, and it would make 3 × 6 sign-ins from one runner's IP against the 3-per-minute limit. Filling locally reuses the guide's working setup unchanged.

Demo accounts keep their untagged addresses (`annika.kotivalo.fi@example.com`, …): each run starts from an empty local database.

### 4. Staging's database is dropped and reimported every deploy

`scripts/staging/reset.ts`:
1. Refuses unless the target is `staging` and the database name in `env.staging` is `kotivalo-staging` (and not production's id), and unless the build about to be deployed is named `kotivalo-staging`, has `env.staging`'s database, bucket and address and no command of its own: a build made without `CLOUDFLARE_ENV=staging` is named `kotivalo` and would replace production.
2. Counts the dump's rows (`INSERT` statements) against `SEED_ROW_BUDGET`; over it, stops before touching anything (decision 8).
3. Lists staging's tables (`sqlite_master`, leaving out `sqlite_%` and `_cf_%`) and drops them all in one `wrangler d1 execute --remote --file` with `PRAGMA defer_foreign_keys = on` first, a table before the ones it refers to (dropping a table deletes its rows, and a cascade into a table whose other parent is gone fails). The SQL is built by a pure function and run in a Workers test against a local D1 with every migration applied and rows in the tables, followed by importing a dump, so a foreign key or a view that breaks the drop shows in CI.
4. Imports the ordered dump (`wrangler d1 execute --remote --file`). The dump holds `d1_migrations`, so staging's schema and its migration record are the branch's; no `migrations apply` runs on staging.

*Why not migrations:* branches with different migrations would leave staging's schema out of step; rebuilding from the branch's own migrations each time makes that impossible. *Why not Time Travel:* a restore to the empty database's bookmark works only within 7 days on the free plan.

### 5. The demo files are copied by key

The receipt and the document of each language are in the local R2 under random keys that the dump references (`receipts`, `property_documents`). `scripts/staging/files.ts` reads the keys from the local D1, gets each from the local bucket and puts it into `kotivalo-staging-files` (`wrangler r2 object get --local` / `put --remote --jurisdiction eu`), about six files. Old files are not deleted one by one: Wrangler can't list a bucket, and their keys leave with the dropped tables. A 30-day lifecycle rule on the bucket (set once by hand) removes them; a receipt on staging older than 30 days without a deploy goes missing, which is acceptable.

### 6. Email on staging: an `outbox` transport in R2

`createOutboxSender(bucket)` in `platform/mailer.server.ts` keeps the 20 latest messages (to, subject, text, time) in one object, `outbox/messages.json`, by read–modify–write. Two sends at the same moment can lose one; staging has one user, so this is accepted. R2 and not D1, so production's schema gets no table it never uses. `GET /api/test/outbox` (`platform/test-inbox.server.ts`) renders them as a plain HTML page in English (an operator's tool, like the hooks, so no messages), escaped, `no-store`. The test inbox (`GET /api/test/inbox`) reads the outbox when the transport is `outbox`.

Signing in on a phone: enter the demo address on `/sign-in`, open `/api/test/outbox` in another tab, read the code. Any address works the same way, for trying a new account.

*Alternatives:* `capture` on staging (in-memory, per isolate: the page may reach another isolate and see nothing); `resend` from a staging sender (the demo accounts are `@example.com`, and it shares the free plan's 100 emails a day with production).

### 7. The test hooks open on `capture` and `outbox`

`isCapturing(env)` becomes `testHooksOpen(env)`: `capture` or `outbox`. The inbox, terms version, Plus and reminders hooks and `x-test-client-ip` use it. The push test hook (`GET /api/test/push`) keeps `isCapturingPush`: staging sends real pushes (`webpush`), so there is nothing captured to show. Opening the hooks on a deployed Worker is acceptable only behind the Access check (decision 9), and the config test pins production to `resend`.

The reminders hook on staging sends its email to the outbox and its push through the real push service, so reminders can be tried on a phone without a cron.

### 8. The free plans' margin

D1's free daily limits (5 million rows read, 100,000 rows written, per Cloudflare's pricing page; to be confirmed in task 1) are per account. A deploy writes every row of the seed once, plus the drop. `SEED_ROW_BUDGET` is set at about twice the measured seed (task 4) and checked by the reset before it writes. With a seed of a few thousand rows, a day of ten deploys stays a small part of the limit; production's own daily writes are checked once (`wrangler d1 info kotivalo --env production`, a read the user runs or allows) before the budget is fixed. R2: a deploy is about ten class A operations. Workers requests: negligible.

### 9. Access, and the Worker's own check

Cloudflare Access (Zero Trust Free, up to 50 users) with a self-hosted application for `staging.kotivalo.app`, allowing only the owner's email by one-time PIN, set up by hand. Cloudflare asks for a payment method on file even on the free plan.

The Worker does not trust that Access is in place: with `APP_ENVIRONMENT` `staging`, `platform/access.server.ts` verifies `Cf-Access-Jwt-Assertion` before the body limit and the app, in `handleRequest()` (`platform/entry.server.ts`, called by `src/server.ts`), (RS256 with Web Crypto against the team's keys from `https://<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs`, cached in the isolate for an hour and refetched on an unknown `kid`; audience `ACCESS_AUD`; `exp` and `nbf`). Anything else gets 403. `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are vars of `env.staging` (not secrets: they are public identifiers). This is what makes the open test hooks acceptable: removing or misconfiguring the Access application closes staging instead of opening it.

*Alternative:* checking only that the header is present is forgeable once Access is gone.

### 10. The band and the robots header

The root route reads `{ environment, build }` from a server function over `platform/` (`APP_ENVIRONMENT`, `STAGING_BUILD`) and renders `StagingBand` above the page on staging: one line, small, `tint.yellow` background, the message `staging_band` with `{build}`. `STAGING_BUILD` is set at deploy (`wrangler deploy --env staging --var STAGING_BUILD:"PR #297 · b2f669b"`). `X-Robots-Tag: noindex, nofollow` is added in `platform/request.server.ts` on staging, so it covers server routes and files too. The build's static assets (`/assets/*`, the icons, the manifest) are served by Cloudflare before the Worker runs, so neither this header nor the Worker's Access check covers them; they are the public repository's code and hold no data, and Access itself covers them; Access's own login page is Cloudflare's and already not indexable.

### 11. The manifest link sends cookies

Chrome fetches the manifest without cookies unless the link has `crossorigin="use-credentials"`; behind Access that request gets Access's redirect and the app can't be installed. The attribute is added everywhere: production's manifest is same-origin and public, so sending cookies with it changes nothing. The service worker script and push work with Access: the script is fetched with cookies, and pushes come from the push service to the browser, not through the Worker.

### 12. The workflow's secrets

The deploy needs a Cloudflare API token that can deploy a Worker and write D1 and R2. An account API token can be limited to one Worker (Editor on `kotivalo-staging`) and one bucket, so it can't deploy over production or reach its files or the backups. A bucket's permission works only through R2's S3 API, so the files are uploaded with it (`scripts/r2/s3.ts`, the signing the monitor already used) and not with Wrangler. D1 can't be limited to one database, nor Workers Routes to one address of the zone, so the token could still change production's database and move its address. To keep that exposure small:
- a token of its own, `CLOUDFLARE_STAGING_TOKEN`, in the GitHub environment `staging` only;
- the jobs that install dependencies and run the app (build, seed) have no secrets; only the last job's steps that run Wrangler on the seed job's artifacts get the token, not its install; the build's name, database, bucket and address are checked against `env.staging` first;
- Renovate's and forks' PRs never reach that job (decision 2), and pnpm's release age and trust checks apply to every install.

The remaining risk: a dependency the owner adds by hand in a PR could change Wrangler in the deploy job's `node_modules`, which then runs with the token. That is the same exposure as production's deploy after a merge, a little earlier.

## Risks / Trade-offs

- [A cancelled deploy leaves staging half-imported] → the next deploy drops everything and starts over; run the workflow by hand to repair.
- [Staging's writes eat into production's D1 daily limit] → the row budget, drafts and Renovate not deployed; production is checked once before the budget is set.
- [Staging is one shared slot: two ready PRs take turns] → the band names the build; deploy one by hand to bring it back.
- [Signing in again after every deploy] → the sessions are in the dropped database; the outbox page makes it a short step.
- [The outbox loses a message on two simultaneous sends] → one user; request a new code.
- [The demo data is filled with the guide's helpers, so a change that breaks them breaks the staging deploy too] → the guide workflow fails the same way on the same PR; the fix is the same.
- [Access needs a payment method on the Cloudflare account] → the user decides; without Access the Worker's own check refuses every request, so staging stays closed rather than open.
- [A migration's effect on old data is still not tried before production] → out of scope (Non-Goals).

## Migration Plan

1. By hand (the user, README "Staging"): create the D1 database and the bucket (EU) with its lifecycle rule; put the secrets; create the Zero Trust organisation and the Access application and note its AUD and team domain; create the API token and the GitHub environment `staging` with it.
2. The PR's commits add the config, the code and the workflow; the workflow's first run deploys the PR itself.
3. Rollback: delete the workflow, or the `env.staging` block. Production is unaffected throughout; nothing in it changes but the manifest link's attribute and the hooks' gate, both covered by existing tests.

## Open Questions

None left. Answered during the implementation:

- D1's free plan allows 5 million rows read and 100,000 rows written a day per account; production wrote 69 rows and read 94,348 in the 24 hours before 2026-12-22.
- The seed has 321 rows (three languages, December 2026; it grows with the months of the year, because the rent is paid up to the month before), so `SEED_ROW_BUDGET` is 700. D1 also counts a row for each index entry (39 indexes), so a deploy writes more than the seed's rows, still a small part of the limit.
