## Why

Trying a feature now means running it on the computer. Production gets every merge, so the first time a change is seen on a phone is in front of real users (#264). A staging environment, deployed from each pull request, lets a change be tried on a phone before it is merged.

## What Changes

- **A staging environment apart from production**: the Wrangler environment `staging`, its own Worker `kotivalo-staging` at `staging.kotivalo.app`, its own D1 database and R2 bucket (EU jurisdiction), its own `BETTER_AUTH_SECRET` and VAPID key pair. No Cron Triggers: the account's 5 are spent down to one, and the reminders are tried with the test hook. A new var `APP_ENVIRONMENT` (`local`, `staging`, `production`) says which one the code runs in.
- **Deployed from pull requests**: a workflow of its own (`staging.yml`, not a required check) deploys every push to a pull request to `develop` that is not a draft, and any branch by hand. Draft PRs, Renovate's PRs and PRs from forks are not deployed. A newer push cancels the running deploy, so the latest push wins. There is one staging, not one per PR. `develop` is not deployed to staging. The PR shows the address through a GitHub deployment (environment `staging`).
- **Fresh demo data on every deploy**: the deploy fills the user guide's demo accounts (`docs/guide/capture/demo.setup.ts`: Annika and Jussi in each of the three languages, with their flats, tenancies, payments, entries, a receipt and a document) into a local database through the app's forms, as the guide's capture does. It then drops every table of staging's database, imports the local dump and copies the files. Staging's schema is therefore always the branch's own migrations, and no wipe needs to be run by hand.
- **Signing in on a phone**: a new email transport `outbox` keeps the latest 20 emails in staging's bucket instead of sending them. The test inbox reads them, and a page `/api/test/outbox` shows them, so a code for a demo account (or any address) can be read on the phone. The test hooks (inbox, outbox, Plus, terms version, reminders, `x-test-client-ip`) are open on `capture` and `outbox` and closed in production.
- **Only the owner reaches staging**: Cloudflare Access (Zero Trust Free, set up by hand) in front of `staging.kotivalo.app`, and the Worker itself refuses on staging every request without a valid Access token (`Cf-Access-Jwt-Assertion`), so a misconfigured or removed Access application does not leave the test hooks open.
- **A band shows the build**: on staging every page shows a thin band "Testiympäristö · PR #297 · b2f669b" (in the user's language), from a var set at deploy.
- **Not indexed**: every staging response carries `X-Robots-Tag: noindex`.
- **The app installs behind Access**: the manifest link gets `crossorigin="use-credentials"`, because Chrome fetches the manifest without cookies otherwise and Access answers with its login page. Harmless in production (same origin).
- Docs: CLAUDE.md ("Environments", "Deploy", "Commands"), README (a "Staging" section: what it is, signing in, setting it up once) and `docs/agents/current-state.md`.

## Capabilities

### New Capabilities
- `staging`: the staging environment: its separation from production, when it is deployed, its demo data, signing in through the outbox, the test hooks, the Access check, the band, `noindex` and the manifest's credentials.

### Modified Capabilities
- `authentication`: "Test inbox for end-to-end tests" says the route responds 404 with any transport other than `capture`; it becomes open with `outbox` too (it reads the outbox there), and still closed with `resend`.

## Impact

- **Tables**: none added or altered; no migration. The outbox lives in R2 (`outbox/messages.json` in staging's bucket), so production's schema does not change.
- **UI screens**: the band on every page on staging only; no Design canvas screen (an operator's marker, not part of the product).
- **Code**: `wrangler.jsonc` (`env.staging`, `APP_ENVIRONMENT`), `src/server/platform/` (the `outbox` transport in `mailer.server.ts`, `testHooksOpen()` in place of `isCapturing()` for the hooks, a new `access.server.ts`, the robots header in `request.server.ts`, the environment and build for the band), `src/routes/__root.tsx` (the band, the manifest link), `src/components/StagingBand.tsx`, `messages/*.json` (`staging_band`), new `scripts/staging/` (the deploy decision, the table drop, the seed's row budget, the file copy) and `.github/workflows/staging.yml`, `src/wrangler-config.test.ts`.
- **Cloudflare account** (by hand, once): the D1 database `kotivalo-staging` and the bucket `kotivalo-staging-files` (EU, a 30-day lifecycle rule), the secrets, a Zero Trust organisation (Free, up to 50 users; Cloudflare asks for a payment method even on Free) with an Access application for `staging.kotivalo.app`, and an API token for the staging workflow kept in the GitHub environment `staging`.
- **Free plans**: D1's and R2's daily limits are per account and shared with production. Each deploy writes the seed's rows to D1; the seed has a row budget the workflow checks (design.md, decision 8).
- **Privacy**: staging holds the fictional demo data and the operator's own test accounts, no user's data. No change to the privacy notice, the record of processing or `TERMS_VERSION`.
- **Production**: unchanged except the manifest link's `crossorigin` and the rename of the test hooks' gate; `src/wrangler-config.test.ts` checks that production keeps `resend`, `webpush`, its own bindings and its crons, and shares none of staging's.
