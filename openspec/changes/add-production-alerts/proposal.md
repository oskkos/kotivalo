## Why

Kotivalo has real users, and nothing tells anyone when production breaks (#262). Every `error` line becomes a Workers Issue, but Issues sends no email. A backup Worker whose Cron Trigger stops raises nothing. A reminder job that fails, or never runs, is noticed only by chance. A site that is down is noticed when a user says so. Today the only signal is someone opening the dashboard.

## What Changes

- A **monitor**: a scheduled GitHub Actions workflow (`.github/workflows/monitor.yml`), run every hour, that checks production from outside Cloudflare and reports each failure as a GitHub issue in this repository:
  - **The site:** `https://kotivalo.app/` and `/sign-in` answer 200, with one retry before it counts as down.
  - **Errors:** `error`-level lines and failed invocations (an uncaught exception, exceeded CPU) of the Workers `kotivalo` and `kotivalo-backup` in the last 24 hours, counted per event through the Workers Observability query API.
  - **The scheduled jobs:** each job's completion line within its window: the daily cleanup, the email reminders and the push reminders (26 hours), and the hourly file backup (3 hours).
  - **The database backup:** the newest dump `d1/<date>.sql` in `kotivalo-backups` is less than 26 hours old and not empty, listed through the R2 REST API.
- **One issue per kind of failure** (labelled `alert`): opened when the failure starts, kept up to date while it lasts, closed with a comment when it recovers. A run that opens a new alert issue, or adds a new event to the open errors issue, ends as failed. GitHub emails the failure of a scheduled workflow to its author, and that email is the notification.
- **A check that cannot run** (the Cloudflare API refuses the token or is down) is an alert of its own kind, so a broken monitor is not taken for a healthy production.
- **Alerts reveal nothing about users.** The repository is public, so an alert issue holds only check names, event names, Worker names, counts, times and a link to the Cloudflare dashboard. It holds no log messages, trace ids, user ids or error texts. The monitor asks Cloudflare only for counts, never for log lines.
- **Trying an alert by hand:** the workflow also runs by hand, with an input `simulate` that makes one check fail. That way the issue, the failed run and the email can be tried in production once for each kind (#262's "Done when").
- **A read-only API token** of its own, `MONITOR_CLOUDFLARE_TOKEN` (a repository secret): _Workers Observability Read_ and _Workers R2 Storage Bucket Item Read_ on `kotivalo-backups` only. The README documents how to create it.
- The backup Worker's hourly file run logs `backup.files_backed_up` on every run, not only when something changed, so that a missing run can be told apart from a quiet one.
- The README's "Production logs and errors" and "Backups and restore" describe the alerts in place of "look at the Issues page now and then".

## Capabilities

### New Capabilities

- `production-alerts`: how production failures are found and reported: the checks (site, errors, scheduled jobs, database backup), their thresholds, trying one by hand, one issue per failure from start to recovery, a check that cannot run, and what an alert may contain.

### Modified Capabilities

(none)

## Impact

- **New:** `.github/workflows/monitor.yml`, `scripts/monitor.ts` (the entry, run with `node`) and `scripts/monitor/` (the checks, the pure decision from check results and open issues to issue actions, and the GitHub calls), with Vitest unit tests over fake `fetch` responses.
- **Changed:** `src/server/platform/backup/worker.ts` (a log line on every file run) and its test, the README, `docs/agents/current-state.md` and CLAUDE.md (the monitor under Commands and Logging).
- **Tables:** none. **UI screens:** none, and no Design canvas screen. **User guide:** nothing a user sees; the requirements go in `docs/guide/not-in-guide.json`.
- **Personal data:** none new. The monitor reads only counts from the logs, and no personal data reaches GitHub. The privacy notice, the record of processing and `TERMS_VERSION` stay as they are.
- **Free plans:** GitHub Actions is free for a public repository. A query reads logs but adds no events to them, so the Workers Free plan's 0.5 GB a day of logs is not affected. Hourly runs make about 5 Cloudflare API calls each, far below the rate limit.
- **By hand, before the merge:** create the token, add the secret and create the `alert` label (README). After the merge: cause each kind of alert once for real (#262's "Done when").
