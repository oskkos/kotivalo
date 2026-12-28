# staging Specification

## Purpose
The staging environment `staging.kotivalo.app`, where its owner tries a pull request on a phone before the merge: apart from production, open only to its owner and to no search engine, deployed from ready pull requests with fresh demo data each time, its emails kept instead of sent, and every page naming the build.
## Requirements
### Requirement: Staging shares nothing with production
The Wrangler environment `staging` SHALL deploy the Worker `kotivalo-staging`, served only at `staging.kotivalo.app` (no `workers.dev` address and no preview URLs), with a D1 database, an R2 bucket and secrets (`BETTER_AUTH_SECRET`, `VAPID_PRIVATE_KEY`) of its own, and its own VAPID public key; none of them SHALL be production's. Staging SHALL have no Cron Triggers. Its `APP_ENVIRONMENT` SHALL be `staging`, production's `production` and the top level's (local development and tests) `local`. Production SHALL keep `EMAIL_TRANSPORT` `resend`, `PUSH_TRANSPORT` `webpush` and its two crons.

**No Playwright test:** it is the deploy configuration, not a page; Vitest reads `wrangler.jsonc`.

#### Scenario: Staging uses none of production's bindings
- **WHEN** `wrangler.jsonc` is read
- **THEN** `env.staging`'s Worker name, D1 `database_id`, R2 bucket, route and VAPID public key each differ from `env.production`'s

#### Scenario: Staging runs no scheduled jobs
- **WHEN** `wrangler.jsonc` is read
- **THEN** `env.staging.triggers.crons` is empty, and `env.production` still has `0 3 * * *` and `0 10 * * *`

#### Scenario: Each environment names itself
- **WHEN** `wrangler.jsonc` is read
- **THEN** `APP_ENVIRONMENT` is `local` at the top level, `staging` in `env.staging` and `production` in `env.production`

### Requirement: Deploying a pull request to staging
A push to a pull request to `develop` SHALL deploy that push's commit to staging, unless the pull request is a draft, was opened by Renovate (`renovate[bot]`) or comes from a fork. Marking a draft as ready for review SHALL deploy it. Any branch SHALL be deployable to staging by hand (`workflow_dispatch`). A newer deploy SHALL cancel one still running, so staging ends up with the latest push. A push to `develop` SHALL NOT deploy to staging. The deploy SHALL appear on the pull request as a GitHub deployment to the environment `staging` with the address `https://staging.kotivalo.app`.

**No Playwright test:** it is a GitHub Actions workflow; Vitest covers the decision of whether an event deploys, a pure function the workflow runs first.

#### Scenario: A push to a ready pull request deploys
- **WHEN** commit `b2f669b` is pushed to pull request 297, which is not a draft and was opened by `oskkos`
- **THEN** the decision is to deploy `b2f669b`, labelled `PR #297`

#### Scenario: A draft pull request is not deployed
- **WHEN** a commit is pushed to a pull request that is a draft
- **THEN** the decision is not to deploy, giving the reason `draft`

#### Scenario: Marking a draft ready deploys it
- **WHEN** pull request 297 is marked ready for review (event `ready_for_review`)
- **THEN** the decision is to deploy its head commit

#### Scenario: Renovate's pull request is not deployed
- **WHEN** a commit is pushed to a pull request opened by `renovate[bot]`
- **THEN** the decision is not to deploy, giving the reason `renovate`

#### Scenario: A fork's pull request is not deployed
- **WHEN** a commit is pushed to a pull request whose head repository is not `oskkos/kotivalo`
- **THEN** the decision is not to deploy, giving the reason `fork`

#### Scenario: A branch deployed by hand
- **WHEN** the workflow is run by hand on the branch `feat/x` at commit `0d8ee2e`
- **THEN** the decision is to deploy `0d8ee2e`, labelled `feat/x`

### Requirement: Staging starts from the demo data on every deploy
Before each deploy to staging the workflow SHALL fill the user guide's demo accounts (in Finnish, Swedish and English) into an empty local database through the app's forms, at the deployed commit, then drop every table of staging's database, import the local database's dump into it and copy the demo data's files into staging's bucket. Staging's schema SHALL therefore be the deployed commit's migrations, and nothing entered on staging before the deploy SHALL remain in its database. The workflow SHALL refuse to import a dump with more rows than the seed's row budget, because D1's daily write limit is shared with production. The drop SHALL refuse to run against any database but staging's.

**No Playwright test:** it runs in the deploy workflow against Cloudflare; a Vitest Workers test runs the table drop and the import against a local D1 with every migration applied, and unit tests cover the budget and the guard.

#### Scenario: A deploy replaces staging's data
- **WHEN** staging's database has a flat `Testikatu 1` added on staging, and a branch is deployed
- **THEN** after the deploy the database has the demo flats `Koivukatu 8 A 14` and `Satamakatu 2 C 5` of each language's Annika, and no `Testikatu 1`

#### Scenario: The schema follows the deployed branch
- **WHEN** a branch with a migration `0042_x.sql` that `develop` does not have is deployed after a branch without it
- **THEN** staging's `d1_migrations` lists `0042_x.sql`, and after a later deploy of `develop`'s state it no longer does

#### Scenario: Every table is dropped
- **WHEN** the drop runs against a local D1 with every migration applied and rows in `properties`, `tenancies` and `user`
- **THEN** no table remains but SQLite's and Cloudflare's own (`sqlite_%`, `_cf_%`), and importing the dump then succeeds

#### Scenario: A seed over its budget is refused
- **WHEN** the dump holds more rows than the budget
- **THEN** the workflow stops before dropping anything, naming the row count and the budget

#### Scenario: The drop refuses production's database
- **WHEN** the drop is asked to run against the database `kotivalo` or the environment `production`
- **THEN** it stops without running a statement

### Requirement: Signing in on staging through the outbox
With `EMAIL_TRANSPORT` `outbox`, the app SHALL send no email but keep each message in its R2 bucket (`outbox/messages.json`), the 20 latest of all addresses, newest first. `GET /api/test/outbox` SHALL show them as a page (recipient, subject, time and text), so a sign-in code can be read on a phone. With any other transport the route SHALL respond 404.

**No Playwright test:** the transport is staging's only; the Playwright tests run with `capture`. Vitest Workers tests cover the transport and the route.

#### Scenario: A sign-in code is kept in the outbox
- **WHEN** `EMAIL_TRANSPORT` is `outbox` and a code is requested for `annika.kotivalo.fi@example.com`
- **THEN** `GET /api/test/outbox` shows an email to `annika.kotivalo.fi@example.com` with that code, and nothing was sent through Resend

#### Scenario: The outbox keeps the 20 latest emails
- **WHEN** 21 emails have been kept
- **THEN** the outbox holds the 20 newest and not the first

#### Scenario: The outbox page is closed elsewhere
- **WHEN** `EMAIL_TRANSPORT` is `resend` or `capture`
- **THEN** `GET /api/test/outbox` responds 404

### Requirement: The test hooks are open only where no email is sent
The test hooks (the test inbox, `POST /api/test/terms-version`, `POST /api/test/plus`, `POST /api/test/reminders` and the `x-test-client-ip` and `x-test-demo` headers, the latter of which plays the demo for one request) SHALL be open when `EMAIL_TRANSPORT` is `capture` or `outbox`, and closed (404, the header ignored) with `resend` and with `off`, the open demo's transport, which sends nothing either but is open to everyone. The captured pushes (`GET /api/test/push`) SHALL be closed in the demo too.

**No Playwright test:** a gate on the configuration; Vitest Workers tests call the hooks with each transport. Every Playwright test uses them with `capture`.

#### Scenario: The Plus hook answers on staging
- **WHEN** `EMAIL_TRANSPORT` is `outbox` and `POST /api/test/plus?email=annika.kotivalo.fi@example.com` is called
- **THEN** it responds 204 and Annika holds Kotivalo Plus

#### Scenario: The test hooks are closed in production
- **WHEN** `EMAIL_TRANSPORT` is `resend`
- **THEN** each test hook responds 404, and `x-test-client-ip` does not change the client IP used for the limits

#### Scenario: The test hooks are closed in the demo
- **WHEN** `EMAIL_TRANSPORT` and `PUSH_TRANSPORT` are `off`
- **THEN** each test hook responds 404, and `x-test-client-ip` and `x-test-demo` change nothing

### Requirement: Only the owner reaches staging
When `APP_ENVIRONMENT` is `staging`, the Worker SHALL serve a request only if it carries a valid Cloudflare Access token (`Cf-Access-Jwt-Assertion`): signed with a key of the Access team's (`ACCESS_TEAM_DOMAIN`), for staging's Access application (`ACCESS_AUD`) and not expired. Every other request that reaches the Worker SHALL be refused with 403 before the app handles it. The build's static files (`/assets/*`, the icons, the manifest, the service worker) are served before the Worker and hold no data; only Access covers them. Outside staging the token SHALL NOT be checked.

**No Playwright test:** Access is Cloudflare's, in front of the deployed Worker; Vitest Workers tests sign tokens with a key pair of their own.

#### Scenario: A request without an Access token is refused
- **WHEN** on staging `GET /api/test/outbox` arrives without `Cf-Access-Jwt-Assertion`
- **THEN** the Worker responds 403 and the outbox is not read

#### Scenario: A request with a valid token is served
- **WHEN** on staging `GET /sign-in` arrives with a token signed by the team's key, for `ACCESS_AUD`, expiring in an hour
- **THEN** the Worker serves the page

#### Scenario: A token for another application is refused
- **WHEN** the token's audience is another Access application's
- **THEN** the Worker responds 403

#### Scenario: An expired token is refused
- **WHEN** the token expired a minute ago
- **THEN** the Worker responds 403

#### Scenario: Production checks no token
- **WHEN** `APP_ENVIRONMENT` is `production` and `GET /sign-in` arrives without a token
- **THEN** the page is served

### Requirement: The staging band names the build
On staging every page SHALL show at its top a band with the word for the test environment and the deployed build, set at deploy (`STAGING_BUILD`): the pull request's number or the branch, and the commit's first seven characters, e.g. "Testiympäristö · PR #297 · b2f669b" (Swedish *Testmiljö*, English *Test environment*). Outside staging no band SHALL be shown.

**No Playwright test:** the band appears only in a staging build, and the Playwright tests run the local one; component tests render it.

#### Scenario: The band names the build
- **WHEN** `APP_ENVIRONMENT` is `staging`, `STAGING_BUILD` is `PR #297 · b2f669b` and the language is Finnish
- **THEN** the page's top shows "Testiympäristö · PR #297 · b2f669b"

#### Scenario: No band in production
- **WHEN** `APP_ENVIRONMENT` is `production`
- **THEN** no band is shown

### Requirement: Staging is not indexed
On staging every response of the Worker SHALL carry the header `X-Robots-Tag: noindex, nofollow`, including the pages that production lets search engines index (the front page, `/privacy`, `/terms`). The build's static files, served before the Worker, are left out. Production's responses SHALL NOT carry it.

**No Playwright test:** a response header of the staging build only; a Vitest Workers test reads the headers.

#### Scenario: The front page on staging is not indexed
- **WHEN** on staging `GET /` is answered
- **THEN** the response has `X-Robots-Tag: noindex, nofollow`

#### Scenario: Production's front page carries no robots header
- **WHEN** in production `GET /` is answered
- **THEN** the response has no `X-Robots-Tag`

### Requirement: The manifest is requested with the sign-in cookies
The page's manifest link SHALL have `crossorigin="use-credentials"`, so the browser sends its cookies with the manifest request and the app can be installed from staging behind Access.

#### Scenario: The manifest link sends credentials
- **WHEN** the front page is opened
- **THEN** its `link[rel="manifest"]` has `crossorigin="use-credentials"`, and `/manifest.webmanifest` answers 200

