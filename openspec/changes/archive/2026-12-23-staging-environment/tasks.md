## 1. Staging's Wrangler environment

- [x] 1.1 With the user (their Cloudflare account; ask before running anything against it): create the D1 database `kotivalo-staging` and the bucket `kotivalo-staging-files`, both `--jurisdiction eu`, and note the database id. Confirm D1's free-plan daily limits on Cloudflare's pricing page, and ask the user to run (or allow) `pnpm exec wrangler d1 info kotivalo --env production` for production's daily rows written (design.md, decision 8)
- [x] 1.2 `wrangler.jsonc`: `env.staging` (decision 1: Worker `kotivalo-staging`, custom domain `staging.kotivalo.app`, `workers_dev` and `preview_urls` false, its D1 and R2, `triggers.crons: []`, observability and Issues on, `secrets.required` `BETTER_AUTH_SECRET` and `VAPID_PRIVATE_KEY`, vars `EMAIL_TRANSPORT` `outbox`, `PUSH_TRANSPORT` `webpush`, `APP_URL`, `LOG_LEVEL` `info`, `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` as placeholders until 7.2, its own `VAPID_PUBLIC_KEY` from `pnpm push:keys`); `APP_ENVIRONMENT` in all three; `pnpm cf-typegen`
- [x] 1.3 `src/wrangler-config.test.ts`: the scenarios of "Staging shares nothing with production" (bindings, route, VAPID key and Worker name differ; no crons on staging, production's two kept; `APP_ENVIRONMENT` per environment), production still `resend` and `webpush`
- [x] 1.4 `docs/agents/current-state.md`: staging's environment; `pnpm check:changed`

## 2. The outbox transport and the test hooks' gate

- [x] 2.1 `platform/mailer.server.ts`: `createOutboxSender()` over staging's bucket (decision 6: the 20 latest in `outbox/messages.json`, newest first), chosen by `EMAIL_TRANSPORT` `outbox`; `testHooksOpen()` in place of `isCapturing()` for the hooks and `x-test-client-ip` (`context.server.ts`, `test-inbox.server.ts`); the push hook keeps `isCapturingPush`
- [x] 2.2 `GET /api/test/outbox` (`platform/test-inbox.server.ts`, route `src/routes/api/test/outbox.ts`): the page, escaped, `no-store`, 404 unless `outbox`; the test inbox reads the outbox under `outbox`
- [x] 2.3 Workers tests: "Signing in on staging through the outbox" (code kept and shown, 20 latest, closed elsewhere), "The test hooks are open only where no email is sent" (Plus hook on `outbox`, every hook 404 and the header ignored on `resend`), and the new scenario of "Test inbox for end-to-end tests" (reads the outbox)
- [x] 2.4 CLAUDE.md (the email transports, the test hooks) and `docs/agents/current-state.md`; `pnpm check:changed`

## 3. The Access check and the robots header

- [x] 3.1 `platform/access.server.ts`: verify `Cf-Access-Jwt-Assertion` (decision 9: RS256 with Web Crypto, the team's keys cached an hour and refetched on an unknown `kid`, `aud`, `exp`, `nbf`), only when `APP_ENVIRONMENT` is `staging`; 403 otherwise; called first in `src/server.ts`
- [x] 3.2 `platform/request.server.ts`: `X-Robots-Tag: noindex, nofollow` on every response on staging
- [x] 3.3 Workers tests with a key pair of the test's own and a fake keys endpoint: the scenarios of "Only the owner reaches staging" and "Staging is not indexed"
- [x] 3.4 CLAUDE.md (a "Staging" item under "Cloudflare stays inside `src/server/platform/`") and `docs/agents/current-state.md`; `pnpm check:changed`

## 4. The band and the manifest link

- [x] 4.1 A server function over `platform/` for `{ environment, build }` (`APP_ENVIRONMENT`, `STAGING_BUILD`), read by the root route; `src/components/StagingBand.tsx` above the page on staging (decision 10)
- [x] 4.2 The message `staging_band` (`Testiympäristö · {build}`) in Finnish, and in Swedish and English with the `translate` skill (*Testmiljö*, *Test environment*; a term bank entry if the skill calls for one)
- [x] 4.3 `__root.tsx`: `crossOrigin: 'use-credentials'` on the manifest link (decision 11)
- [x] 4.4 Component tests for "The staging band names the build" (the band on staging, none in production); a Playwright test for "The manifest is requested with the sign-in cookies" (`e2e/installable-app.spec.ts` or its own spec; read `e2e/support/README.md` first); run that spec locally
- [x] 4.5 `docs/agents/current-state.md`; `pnpm check:changed`

## 5. The deploy decision, the seed and the reset

- [x] 5.1 `scripts/staging/decide.ts`: the pure decision over the GitHub event (decision 2) and a small entry that writes `deploy`, `reason`, `sha` and `build` to `GITHUB_OUTPUT`; unit tests for the scenarios of "Deploying a pull request to staging"
- [x] 5.2 `scripts/staging/reset.ts`: the guard (only `--env staging`, the database `kotivalo-staging`, never production's id), the dump's row count against `SEED_ROW_BUDGET`, the drop SQL built by a pure function, then the import; unit tests for the guard and the budget, and a Workers test (`*.server.test.ts`) that runs the drop and an import against a local D1 with every migration applied ("Every table is dropped", "A deploy replaces staging's data", "The schema follows the deployed branch")
- [x] 5.3 `scripts/staging/files.ts`: copy the demo data's files by the keys in the local D1 (decision 5)
- [x] 5.4 Measure the seed: run the guide's three demo projects once locally against a fresh local D1 (a fresh `GUIDE_DEMO_TAG` is not needed, the database is new: use `--persist-to` a scratch folder), count the dump's rows, set `SEED_ROW_BUDGET` at about twice that, and record the count in design.md's open question
- [x] 5.5 `knip.json` for the new entry scripts, `package.json` scripts if any; `pnpm check:changed`

## 6. The workflow and the docs

- [x] 6.1 `.github/workflows/staging.yml` (decisions 2, 3 and 12): `decide` → `seed` (no secrets: build, the demo projects, export, order, count; uploads the dump, the files and the staging build as artifacts) → `deploy` (environment `staging` with its URL, `CLOUDFLARE_STAGING_TOKEN`: reset, files, `wrangler deploy --env staging --tag <sha> --var STAGING_BUILD:…`); concurrency `staging`, cancel in progress; actions pinned by SHA; `persist-credentials: false` (`scripts/ci/workflows.test.ts`)
- [x] 6.2 README: a "Staging" section (what it is, when it deploys, signing in through the outbox, Plus and reminders through the hooks, the free-plan margin, setting it up once: resources, lifecycle rule, secrets, Access, token, GitHub environment); CLAUDE.md "Environments", "Deploy" and "Git and CI"; `openspec/config.yaml` if its summary is affected
- [x] 6.3 `docs/guide/not-in-guide.json`: each `staging` requirement with the reason (an operator's environment, not part of the app users see); `pnpm guide:check`
- [x] 6.4 `docs/agents/current-state.md`; `pnpm check:changed`; push and mark the PR ready

## 7. Setting it up and the first deploy (the user, by hand)

- [x] 7.1 Secrets: `wrangler secret put BETTER_AUTH_SECRET --env staging` (a new random value) and `VAPID_PRIVATE_KEY --env staging` (the pair from 1.2)
- [x] 7.2 Zero Trust organisation (Free plan) and an Access self-hosted application for `staging.kotivalo.app`, one-time PIN for the owner's email only; put its AUD and team domain into `env.staging`'s vars (a commit)
- [x] 7.3 The bucket's 30-day lifecycle rule; an account API token (the four policies in README, "Staging") as `CLOUDFLARE_STAGING_TOKEN` in a new GitHub environment `staging`
- [x] 7.4 The PR's push deploys it: the PR shows the deployment, `staging.kotivalo.app` asks for Access, signing in as `annika.kotivalo.fi@example.com` with the code from `/api/test/outbox` works on a phone, the band names the PR, and a request without Access is sent to its sign-in page (the Worker's own 403 behind it is covered by tests: Access answers first and `workers_dev` is off)
- [x] 7.5 CI green on the last push

## 8. Archive

- [x] 8.1 `openspec archive staging-environment` as the PR's last commit
