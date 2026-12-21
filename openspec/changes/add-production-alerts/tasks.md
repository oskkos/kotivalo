## 1. The file backup logs every run

- [x] 1.1 `src/server/platform/backup/worker.ts`: log `backup.files_backed_up` on every hourly run, also when nothing changed (all counts 0); a test in the backup Worker's tests for "A file run with nothing to copy still logs its line"
- [x] 1.2 README "Backups and restore": the line is written every hour
- [ ] 1.3 `pnpm check:changed`, commit `feat(backup): log every file backup run`

## 2. The checks

- [x] 2.1 Before writing the query: with `MONITOR_CLOUDFLARE_TOKEN` (the user creates it first, README draft in 4.3) or the dashboard's Query Builder, confirm the keys for our JSON field `event`, `$workers.scriptName`, `$workers.outcome` and `$metadata.level` through `telemetry/keys`, and the shape of a `calculations` response grouped by two keys. Record the findings in the test fixtures. If `event` can't be grouped by, use the fallback in design.md
- [x] 2.2 `scripts/monitor/checks.ts`: the thresholds and event names as constants; `checkSite(fetch, sleep)` (two paths, one retry after 30 s, a bot check is unknown); `checkErrors(fetch, now)` (one `calculations` query, the last 24 hours, the two ORed filter groups, `(no event)` for lines without one); `checkJobs(fetch, now)` (one query of the four completion events, per-job windows); `checkDatabaseBackup(fetch, now)` (R2 REST listing of `d1/`, `cf-r2-jurisdiction: eu`, paged); every Cloudflare request retried once, then unknown with only its status
- [x] 2.3 `scripts/monitor/checks.test.ts`: the scenarios of "Alerting when the site is down", "Alerting on errors in production", "Alerting when a scheduled job has not run" (except the backup Worker's), "Alerting when the database backup is missing" and "Alerting when a check cannot run", over fake `fetch` responses shaped after 2.1
- [x] 2.4 `pnpm check:changed`, commit `feat(monitor): check the site, errors, scheduled jobs and the database backup`

## 3. Alert issues

- [x] 3.1 `scripts/monitor/decide.ts`: the pure decision from check results and open `alert` issues to actions (`open`, `update`, `close` with a recovery comment), the markers `<!-- alert:<kind> -->`, the rendered titles and bodies (names, counts, statuses, dump keys, times and dashboard links only), the run's outcome (failed when an issue opened or a new Worker and event pair joined the errors issue), and `simulate`
- [x] 3.2 `scripts/monitor/github.ts`: list open issues labelled `alert` (paged), create, edit, comment and close, over `fetch` with `GITHUB_TOKEN`
- [x] 3.3 `scripts/monitor.ts`: the entry, reading the environment (`MONITOR_SIMULATE` only when given), running the checks with `Promise.allSettled`, applying the actions, a table in `GITHUB_STEP_SUMMARY` and the exit code
- [x] 3.4 `scripts/monitor/decide.test.ts`: the scenarios of "One alert issue per failure until it recovers", "Alert issues hold no personal data" (responses with personal-looking text that must not appear) and "Trying an alert by hand"; `github.test.ts` for the requests it sends
- [x] 3.5 `pnpm check:changed`, commit `feat(monitor): open, update and close one alert issue per failure`

## 4. The workflow and docs

- [x] 4.1 `.github/workflows/monitor.yml`: `schedule` `17 * * * *` and `workflow_dispatch` with the `simulate` choice input; `permissions: { contents: read, issues: write }`; its own `concurrency`; checkout with `persist-credentials: false`, the shared setup action, actions pinned by SHA; `node scripts/monitor.ts` with `MONITOR_CLOUDFLARE_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `GITHUB_TOKEN`
- [x] 4.2 Knip: confirm `pnpm knip` sees `scripts/monitor.ts` as an entry; otherwise add it to `knip.json`
- [x] 4.3 README: a section "Alerts" (what is checked, the windows, one issue per failure, the email of a failed run going to the workflow's author or whoever re-enables it, the 60-day inactivity rule, trying an alert with `simulate`, and the token's exact permissions and how to create it); "Production logs and errors" and "Backups and restore" point to it instead of "look now and then"
- [x] 4.4 CLAUDE.md: the monitor under Commands (how to run it locally, how to run its tests) and in Logging (a job's completion line is what the monitor watches, so a new scheduled job gets one and a check); `docs/agents/current-state.md`; `openspec/config.yaml` if its summary changes
- [x] 4.5 `docs/guide/not-in-guide.json`: the change's seven requirements with the reason "operations, not seen by a user" (with the archive commit instead, if `pnpm guide:check` refuses entries for requirements not yet in the main specs)
- [x] 4.6 `pnpm check:changed`, commit `ci(monitor): run the production checks every hour`

## 5. Try it and archive

- [ ] 5.1 Push; CI green on the last push (`gh pr checks`)
- [ ] 5.2 Run the `pr-review` skill and fix its findings
- [ ] 5.3 Before the merge, by hand (the user): create the token, the repository secret `MONITOR_CLOUDFLARE_TOKEN` and the label `alert`
- [ ] 5.4 `openspec archive add-production-alerts`, commit `docs(openspec): archive add-production-alerts`

After the merge (outside this PR, since `workflow_dispatch` needs the workflow on `develop`): runs with `simulate` for `site`, `errors` and `database-backup`, each followed by a run without it, and one run with a wrong token. Confirm the email and the closing comment of each, then close #262 (its "Done when").
