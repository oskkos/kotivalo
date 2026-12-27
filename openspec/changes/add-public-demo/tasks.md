## 1. The demo's environment and its read-only bindings

- [x] 1.1 `platform/demo.server.ts`: `isDemo()` and the two people's addresses with the tag of `x-test-demo` (design.md, decision 1), honoured only where the test hooks are open
- [x] 1.2 A read-only D1 and R2 (decision 2), used by `getRequestContext()` in the demo; Workers tests: "A write past the refusal fails" (alone, in a batch, `WITH … INSERT`, `exec`, a file), "Reading works in the demo", "Production saves as before"
- [x] 1.3 `EMAIL_TRANSPORT` and `PUSH_TRANSPORT` `off` (the senders throw), `AI_PROVIDER` `stored` (decision 6); Workers tests for "The test hooks are closed in the demo" and "The demo shows stored readings and makes none"
- [x] 1.4 `wrangler.jsonc`: `env.demo` (its own Worker, D1, R2, route, no crons, no secrets, vars, the `ratelimits` binding, traces and invocation logs off), with the database id once the user has made it (8.1); `pnpm cf-typegen`; `src/wrangler-config.test.ts`: the scenarios of "The demo shares nothing with production", and that production uses neither `capture` nor `stored`
- [x] 1.5 CLAUDE.md (environments, transports, `AI_PROVIDER`, `isDemo()`) and `docs/agents/current-state.md`; `pnpm check:changed`

## 2. The role, the limit and the headers

- [ ] 2.1 `platform/demo-auth.server.ts`: the demo's `Auth` over the cookie `kotivalo_demo` (decision 4), chosen in `getRequestContext()`; Workers tests: both roles, an unknown role, no cookie, the locale from the request, the cookie ignored outside the demo
- [ ] 2.2 `POST /api/demo/role`: sets the cookie, 303 to `/`, logs `demo.entered` (role, locale, first or change); 405 for `GET`, 404 outside the demo; Workers tests for "A link can't choose a role" and "Entering is counted"
- [ ] 2.3 `handleRequest()`: the request limit in the demo (429 before the app); `X-Robots-Tag` in the demo; `POST /api/log` answers 204 there and writes nothing; Workers tests for "The demo is not indexed and limits requests" and "The browser's log lines are dropped"
- [ ] 2.4 CLAUDE.md (the demo's cookie and auth) and `docs/agents/current-state.md`; `pnpm check:changed`

## 3. Refusing changes

- [ ] 3.1 The server-side function middleware in `src/start.ts` over a pure decision in `features/demo/`: every `POST` function but `READS_WITH_POST` is refused with the thrown 403 (decisions 2 and 3), logged as `demo.change_refused` with its name and the role; tests: refused by default, the list's names exist, the line has no content
- [ ] 3.2 `failureReason()`, `clientLog.error()` and `src/lib/reasons.ts`: `demo_read_only` and `demo_no_ai`; `ReasonAlert` shows them as information with _Luo ilmainen tili_; component tests
- [ ] 3.3 `useReceiptReading`, `usePaperReading` and the tax help page pass the reason on instead of "failed"; component tests
- [ ] 3.4 The Finnish messages, and Swedish and English with the `translate` skill; CLAUDE.md (Server functions) and `docs/agents/current-state.md`; `pnpm check:changed`

## 4. The role page, the band and the account page

- [ ] 4.1 `getDeployment()` says `demo`; `knownDeployment` is kept in the browser only; the hook `useDemo()` (role or none)
- [ ] 4.2 `/demo` (`features/demo/RolePage.tsx`): the text, the two role buttons as plain forms, the language menu and the legal links; not found outside the demo; the redirects from `/`, `/sign-in` and `_authed`
- [ ] 4.3 `features/demo/DemoBand.tsx` in the root route; colours from the palette roles
- [ ] 4.4 In the demo: `AccountPage`'s language and appearance through the cookies (decision 5), no Sign out, no _Sovellus_, no install card or lines, no manifest link
- [ ] 4.5 Messages in three languages (`translate` skill)
- [ ] 4.6 `e2e/support/demo.ts` (a tag of its own, the two people with a shared flat, a page in the demo with `x-test-demo`) and its entry in `e2e/support/README.md`; `e2e/public-demo.spec.ts`: every scenario of "Entering the demo without an account", "The band names the demo and the role", "The demo saves nothing" (in the browser), "A refused change leads to a free account" and "What works in the visitor's browser in the demo"; an axe scan of `/demo` and a page with the band; run that spec locally
- [ ] 4.7 `docs/agents/current-state.md`; `pnpm check:changed`

## 5. The deploy scripts' second target

- [ ] 5.1 `scripts/staging/`: the table of targets, and the target as an argument of the reset, the files' upload and their guards (decision 8); unit tests: the reset for `demo` uses `--env demo`, a build or database of another environment and `production` are refused; staging's tests stay
- [ ] 5.2 `scripts/smoke-test.ts`: no `www` check outside production's origin; test
- [ ] 5.3 `pnpm check:changed`

## 6. The demo's data

- [ ] 6.1 Move the shared parts of `docs/guide/capture/demo.setup.ts` to a module, with no change in what it fills in
- [ ] 6.2 Sample papers and receipts from HTML templates, marked _Esimerkki_: a lease, a charge invoice that matches the capture's answer, a repair receipt
- [ ] 6.3 `public-demo.setup.ts`, `docs/guide/playwright.demo.config.ts` and `pnpm demo:fill` (decision 7): the spec's flats, Plus for Annika only, two years of rent and entries, the stored reading, and the checks of "The demo's flats show what Plus adds"
- [ ] 6.4 Fill it in once locally, count the dump's rows against `SEED_ROW_BUDGET`, and look through both roles' pages at 390 and 1280 px: flats, a flat, income and costs, statistics, year summary, a paper with its reading
- [ ] 6.5 The Vitest check of the exported rows; `knip.json`, CLAUDE.md (Commands); `pnpm check:changed`

## 7. The workflow, the front page and the documents

- [ ] 7.1 `.github/workflows/demo.yml` (decision 8): `seed` without secrets, `deploy` with the token only in its three steps, the schedule, `workflow_dispatch` and the smoke test; `scripts/ci/workflows.test.ts` for the token and the triggers
- [ ] 7.2 The front page's _Kokeile demoa_ under the sign-in button, with its line, in three languages; the sign-in button still in view at 390 × 844; `e2e/front-page.spec.ts` for "Opening the demo from the front page"; run that spec locally
- [ ] 7.3 The privacy notice's cookie paragraph in three languages, `PRIVACY_DATE`, `docs/privacy/record-of-processing.md`; the test of "The notice names the demo's cookie"
- [ ] 7.4 README, "Demo": what it is, setting it up once, running it by hand, reading the counts in Workers Logs, and turning it off if it eats the Free plan's requests
- [ ] 7.5 The user guide's start page (`aloitus.mdx`) in three languages mentions the demo and cites the changed requirements; the other `public-demo` requirements in `not-in-guide.json` with reasons; `pnpm guide:check`
- [ ] 7.6 CLAUDE.md ("Git and CI", "Environments"), `CONCEPT.md` if it lists the environments, `docs/agents/current-state.md`; `pnpm check:changed`; push, CI green

## 8. Setting it up and the first deploy (with the user)

- [ ] 8.1 The user (ask before running anything against their account): `wrangler d1 create kotivalo-demo --jurisdiction eu` (before 1.4), the bucket `kotivalo-demo-files` in the EU with a 30-day lifecycle rule, an account API token as staging's but for `kotivalo-demo` and its bucket, and the GitHub environment `demo` with `CLOUDFLARE_DEMO_TOKEN`, limited to `develop` and, for now, this branch. The Worker must exist before the token can name it
- [ ] 8.2 The first deploy from the branch with a temporary `push` trigger (Migration Plan); check that the rate limiting binding works on the Free plan, the robots header, and that `/api/test/*` answers 404
- [ ] 8.3 The user tries both roles on a phone and a computer; findings fixed
- [ ] 8.4 Remove the temporary trigger; the user removes the branch rule

## 9. Review and archive

- [ ] 9.1 The `pr-review` skill; findings fixed; CI green on the last push
- [ ] 9.2 `openspec archive add-public-demo` as the PR's last commit
