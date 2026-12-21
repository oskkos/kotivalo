## Context

Production is the Worker `kotivalo` (requests, the 03:00 and 10:00 UTC crons) and the backup Worker `kotivalo-backup` (a D1 dump at 01:00 UTC, files every hour at :30). Both write JSON lines through `platform/logger.server.ts`, and every `error` line becomes a Workers Issue. Nothing sends a notification (README, "Production logs and errors"). CI's deploy job has a smoke test, but it runs only after a deploy.

The jobs already write a completion line: `privacy.expired_data_deleted`, `reminders.run_completed`, `reminders.push_run_completed` and `backup.database_exported`. Their failures are `error` lines (`privacy.cleanup_failed`, `reminders.run_failed`, `scheduled.job_failed`, `backup.database_failed`, …). The file backup logs `backup.files_backed_up` only when a run changed something.

Constraints: free plans only; the repository is public; a token for the monitor must be read-only and narrow; the app's Cloudflare-specific code stays in `src/server/platform/`, but deploy and CI tooling in `scripts/` already talks to Cloudflare (`scripts/ci/smoke.ts`, `worker-size.ts`).

## Goals / Non-Goals

**Goals:**
- An email within about an hour when the site is down, an `error` line or failed invocation appears, a scheduled job does not run, or the database dump is missing.
- One email per failure, not one per hour, and a visible record of when it started and recovered.
- A broken monitor shows as a failure, not as silence.

**Non-Goals:**
- Paging, on-call or chat. Email through GitHub is enough for one maintainer.
- Response times, CPU time or quota dashboards. Cloudflare's own dashboards show them.
- Monitoring Resend or the push services directly: their failures already are `error` or `warn` lines in the app.
- Watching the watcher. If GitHub stops running the schedule, nothing alerts (see Risks).

## Decisions

### A scheduled GitHub Action, not a Workers Issues automation

Issues automations send to a webhook, a chat or an incident tool. A webhook to GitHub's API needs a bearer token, and Cloudflare's webhook sends only its own `cf-webhook-auth` secret. That would need a receiving Worker holding a GitHub token, which is more code, a new place for a secret, and a check that runs inside the platform it watches. A GitHub Action runs outside Cloudflare, is free in a public repository, can check the site's liveness, and needs only a read-only Cloudflare token. It also covers what Issues can't: a job that never ran writes no error.

Alternatives: a free uptime service for liveness only (a second place to configure, and it covers none of the rest); Cloudflare's log-based Monitors (a separate product with its own setup, and it runs inside Cloudflare).

### Hourly, at minute 17

The user chose hourly. GitHub delays scheduled runs under load, worst at the top of the hour, so the cron is `17 * * * *`. All windows (24 h, 26 h, 3 h) are much longer than an hour, so a delayed or dropped run only delays an alert. It doesn't hide one.

### Notification: the failed run, with the issue as state

GitHub documents that the failure of a scheduled workflow is emailed to the workflow's author: the user who added the schedule, or who last changed it or enabled it again. It does not document whether watching the repository emails a bot-opened issue. So the run fails exactly when something new needs attention: it opened an issue, or a new Worker and event pair joined the open errors issue. It succeeds otherwise. The issue carries the state between runs and the record, with no other storage (no cache, no artifact). A run that fails because the monitor itself broke (GitHub's API refused) also emails, which is the right outcome.

Each issue's body starts with a marker `<!-- alert:<kind> -->`. The kinds are `site`, `errors`, `job:cleanup`, `job:reminders`, `job:push-reminders`, `job:file-backup`, `database-backup`, and `cannot-check:<check>`. The monitor lists open issues labelled `alert` and matches them by marker, never by title, so a title can be reworded. A lasting failure only edits the body (latest check time, current rows), because an edit sends no notification and a comment does.

### Errors: a 24-hour window of counts, closed after a quiet day

Each run asks for the last 24 hours, not "since the last run". That needs no stored cursor and loses nothing when GitHub delays or drops a run. The cost: the errors issue closes only after 24 hours without an error. A new pair after the issue opened still fails the run (a new email), but the same pair recurring does not.

The queries use the `calculations` view (`count`), so the response holds counts and group keys only, and no log line, user id or trace id ever reaches the runner. What production answered (task 2.1, 2026-12-21) changed the plan of one ORed query into three:

- Our JSON lines are `$metadata.type` `cf-worker`, with `event` as a top-level key and the console method as `$metadata.level`. An invocation is `cf-worker-event`, with `$workers.outcome` and no `event`. Cloudflare's own security events (vulnerability scans, about 150 a day) are also `error` level, as `security`, so every query filters on the type.
- A row with no value for a group-by key is left out of the counts, so one query grouped by Worker, event and outcome would drop both the invocations (no `event`) and the lines (no outcome).

- The browser's lines (written by `/api/log`) are `cf-worker` lines of `kotivalo` too, with the field `source` `client`; the server's lines have no `source`. A filter `source` `is_null` keeps the server's lines; `neq` `client` drops every line without `source` and matches nothing.

So the errors check sends five queries, filtered on the two Workers: the server's `error` lines (`source` `is_null`) grouped by Worker and event; the same lines grouped by Worker alone, whose surplus is the lines with no `event` (a library's own `console.error`), shown as `(no event)`; invocations of type `cf-worker-event` whose outcome is not `ok` and not `canceled`, grouped by Worker and outcome (`canceled` is a browser that went away, not a bug); and the browser's `error` lines (`source` `client`), once grouped by Worker and event but filtered on the browser's own errors (`app.uncaught_error`, `app.unhandled_rejection`, `app.render_error`), once grouped by Worker alone.

The browser's errors alert like the server's, but `/api/log` takes lines from anyone, signed in or not, with any well-formed event name. So only those three names reach the issue, and the surplus of the browser's lines over them is one row, `(browser: other event)` (a feature's `*_failed`, or a name someone made up). An outsider can still open the errors issue that way, but not write into it. The `<!-- seen: … -->` list keeps the latest 200 pairs and every cell is cut to 100 characters, so the body stays far below GitHub's 65,536 characters, and one refused GitHub call does not stop the run's other actions.

### Scheduled jobs: their completion lines, one check per job

The same API answers, per event, whether a completion line was written in the window: one `count` over the longest window (26 hours), filtered on the four event names, on `$workers.eventType` `scheduled` (a cron run; the browser's lines through `/api/log` are `fetch`) and on `source` `is_null`, and grouped by Worker and event. Each job in `JOBS` names its Worker (`kotivalo-backup` for `backup.files_backed_up`, `kotivalo` for the others) and matches only its own Worker and event, so a line someone sends to `/api/log`, or the right event from the wrong Worker, can't make a stopped cron look healthy. The response's `series` gives each group's `lastSeen` (UTC), which is compared with each job's own window. A missing line fails that job's check. The windows are 26 hours for the daily jobs (a day and two hours' grace) and 3 hours for the hourly file backup.

The file backup currently logs only when it changed something, so a quiet hour and a dead cron look the same. It will log `backup.files_backed_up` on every run: 24 lines a day, negligible against the free log allowance.

A job that fails writes an `error` line and then also misses its completion line, so one cause can open two issues (errors and the job). That is acceptable: the second follows only after the job's window, and both close as soon as it works again.

### Database backup: the bucket, not the log

The dump in the bucket is the thing that matters, and `backup.database_exported` adds nothing to it. R2's S3 API lists `d1/` objects with their `LastModified` and `Size` (`ListObjectsV2` at `<account>.eu.r2.cloudflarestorage.com`). Not the REST API's object listing: it answers 403 to a token limited to one bucket, and wants the account's R2 read, which would also read `kotivalo-files` (tried against production, 2026-12-21). The S3 keys come from the same token: its id (from `tokens/verify`) is the access key and the SHA-256 of its value the secret, and the request is signed with SigV4 over `node:crypto`, with no dependency. Dump keys are dates, so the newest is the last in key order; the listing is paged with `continuation-token` and stays well under 1000 keys (30 days are kept). The file backup has no such check: a new file copy appears only when a user uploads a file, so its age says nothing. Its completion line stands in for it.

### A check that cannot run is its own failure

A 401 or 403 (an expired or wrongly scoped token), a 429, a 5xx, a network error or a bot check makes the check "unknown". Unknown never closes or opens that check's own issue; it opens `cannot-check:<check>`, which closes on the next answer. Each request gets one retry after a short wait before it counts as unknown, so a passing API glitch doesn't email. Checks run independently (`Promise.allSettled`), so one unknown check doesn't stop the others.

### Code layout and testing

- `scripts/monitor.ts`: the entry (`node scripts/monitor.ts`, as `scripts/smoke-test.ts`), reading `GITHUB_TOKEN`, `GITHUB_REPOSITORY`, `MONITOR_CLOUDFLARE_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `MONITOR_SIMULATE` (the dispatch input; empty on a schedule). It writes a short table to `GITHUB_STEP_SUMMARY` and sets the exit code.
- `scripts/monitor/checks.ts`: each check as a function of `fetch` and `now`, returning `{ kind, status: 'pass' | 'fail' | 'unknown', rows }`. The thresholds and event names are constants at the top.
- `scripts/monitor/decide.ts`: the pure part. Check results plus open issues give actions (`open`, `update`, `close`), whether the run fails, and the rendered title and body of each issue. Most of the scenarios are tests of this function.
- `scripts/monitor/github.ts`: list open `alert` issues, create, edit, comment and close, over `fetch`.
- Tests: `scripts/monitor/*.test.ts` in the `unit` project, with fake `fetch` responses shaped after the documented API responses. Each scenario of the spec is a `test()` under its requirement's `describe`. The privacy requirement is tested by rendering issues from responses that contain personal-looking text and asserting it is absent.
- The workflow: `.github/workflows/monitor.yml`, `schedule` plus `workflow_dispatch` (to try it by hand), `permissions: { contents: read, issues: write }`, `concurrency` of its own, checkout with `persist-credentials: false` (`workflows.test.ts`), the shared setup action, actions pinned by SHA.
- Knip: the entry is run by path from a workflow. If Knip's GitHub Actions plugin doesn't pick it up as it does `smoke-test.ts`, it goes in `knip.json`.

### The token

One account API token, `MONITOR_CLOUDFLARE_TOKEN`, for the Kotivalo account only: _Workers Observability Read_ (the whole account, as the query API is the account's), and _Workers R2 Storage Bucket Item Read_ limited to `kotivalo-backups` (EU). It can't change anything and can't read the app's files bucket. It is a repository secret, not in the `production` environment, so the monitor doesn't wait for the environment's rules. Scheduled workflows run only on `develop`, and forks never see repository secrets. `CLOUDFLARE_ACCOUNT_ID` is already a repository secret.

## Risks / Trade-offs

- [GitHub stops the schedule: 60 days without repository activity in a public repository, or an outage] → Nothing alerts. The repository is active daily, and Renovate's weekly PRs count as activity. The README says so, and the monitor's last run shows on the Actions tab.
- [The failure email goes to the workflow's author or whoever re-enables it, not to "the owner"] → The author is the maintainer. The README notes that re-enabling the workflow moves the notifications to whoever re-enables it.
- [The free log allowance (0.5 GB a day) runs out and Workers Logs stops ingesting until 00:00 UTC] → Completion lines go missing, so job checks fail. That is a true signal that logs are off, and the alert text says to check the allowance first.
- [The field keys differ from the docs' examples] → Checked against `telemetry/keys` before the query is written into tests (task 2.1). If `event` is not queryable, the fallback is grouping by `$metadata.message` and parsing the event name from it on the runner. That reads only the event name, so the no-personal-data rule holds.
- [Alerts are public: anyone can see when Kotivalo is down or failing] → Accepted by the user. They hold only names and counts. The errors issue links to the dashboard, where the details are.
- [An error storm keeps the errors issue open for a day after it ends] → Accepted for the sake of a stateless window. The issue's body shows when the last error was seen.
- [A bot check from GitHub's runners would keep `cannot-check:site` open] → It's a real reason to look (the WAF blocks monitoring). If it happens often, the site check gets a header the zone's rules allow.

## Migration Plan

1. Before the merge: create the token, add `MONITOR_CLOUDFLARE_TOKEN` as a repository secret, and create the `alert` label (README).
2. Merge. The backup Worker's new log line deploys with the app. The monitor starts at the next :17.
3. Try each kind once for real (#262's "Done when"). The workflow's `workflow_dispatch` takes an input `simulate` (`site`, `errors`, `database-backup` or a job). It replaces that check's result with a failure, so the issue, the failed run and the email happen for real. A second run without it closes the issue. A run with a deliberately wrong token tries the cannot-check path. The detection itself is covered by the unit tests, and later by the first real failure. These runs are done by hand after the deploy, not in CI.
4. Rollback: disable the workflow. Nothing else depends on it.

## Open Questions

- None open about the try: `simulate` is the real try (decided by the user). The backup Worker's cron is not paused.
