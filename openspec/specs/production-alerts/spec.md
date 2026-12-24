# production-alerts Specification

## Purpose
How production is watched from outside Cloudflare: an hourly check of the site, the errors, the scheduled jobs and the database backup, one GitHub alert issue per failure that opens, updates and closes itself, checks that cannot run, no personal data in the issues, and trying an alert by hand.
## Requirements
### Requirement: Alerting when the site is down
Every hour the monitor SHALL request `https://kotivalo.app/` and `https://kotivalo.app/sign-in` from outside Cloudflare. When either does not answer 200, it SHALL try both again after 30 seconds, and only a second failure SHALL count as the site being down. An answer that is Cloudflare's bot check (`cf-mitigated: challenge`) SHALL count as a check that could not run, not as the site being down, unless the other page fails without one: then the site is down.

**No Playwright test:** the monitor runs in GitHub Actions against production, not in the app; Vitest covers it over fake responses.

#### Scenario: A site that fails twice is down
- **WHEN** `/sign-in` answers 503 and, 30 seconds later, 503 again
- **THEN** the site check fails, naming `/sign-in` and status 503

#### Scenario: A site that recovers on the retry is up
- **WHEN** `/` answers 502 and, 30 seconds later, both `/` and `/sign-in` answer 200
- **THEN** the site check passes

#### Scenario: A bot check is not a down site
- **WHEN** `/` answers 403 with the header `cf-mitigated: challenge`, twice
- **THEN** the site check could not run, and the site is not reported as down

### Requirement: Alerting on errors in production
Every hour the monitor SHALL count, through the Workers Observability query API, the `error`-level log lines and the failed invocations (an outcome other than `ok` and `canceled`) of the Workers `kotivalo` and `kotivalo-backup` in the last 24 hours, per Worker and per event (the line's `event` field, or for a failed invocation its outcome). The check SHALL fail while any count is above zero, and SHALL ask the API only for counts, never for the log lines themselves. Anyone can send the browser's lines (`source` `client`, through `/api/log`), so the check SHALL name a browser line's event only for the browser's own errors (`app.uncaught_error`, `app.unhandled_rejection`, `app.render_error`) and SHALL count every other browser `error` line in one row, `(browser: other event)`; the server's lines are those without `source`. The runtime's own error `Network connection lost.` of a request, a line without an `event`, SHALL NOT count: it means that the connection broke, mostly a bot hanging up, while an error thrown in the app's handling of a request has an event.

**No Playwright test:** the monitor runs in GitHub Actions against production; Vitest covers it over fake responses.

#### Scenario: Error lines fail the check
- **WHEN** the last 24 hours hold three `error` lines `reminders.push_run_failed` from `kotivalo` and nothing else
- **THEN** the errors check fails with one row: `kotivalo`, `reminders.push_run_failed`, 3

#### Scenario: A failed invocation fails the check
- **WHEN** the last 24 hours hold one invocation of `kotivalo-backup` with the outcome `exceededCpu`
- **THEN** the errors check fails with one row: `kotivalo-backup`, `exceededCpu`, 1

#### Scenario: Cancelled requests and warnings are not errors
- **WHEN** the last 24 hours hold 40 invocations with the outcome `canceled` and 12 `warn` lines `authentication.limit_reached`
- **THEN** the errors check passes

#### Scenario: A lost connection is not an error
- **WHEN** the last 24 hours hold four `error` lines `Network connection lost.` without an event from requests to `kotivalo`, and nothing else
- **THEN** the errors check passes

#### Scenario: A browser line with an invented event is not named
- **WHEN** the last 24 hours hold five browser `error` lines `any_words_or_a_persons_name.here`, two `made_up.event` and three `app.render_error`
- **THEN** the errors check fails with the rows `kotivalo`, `(browser: other event)`, 7 and `kotivalo`, `app.render_error`, 3, and no invented name

#### Scenario: The query asks only for counts
- **WHEN** the monitor queries the errors of the last 24 hours
- **THEN** the query uses the `calculations` view with a `count` grouped by Worker and event, and no `events` view

### Requirement: Alerting when a scheduled job has not run
Every hour the monitor SHALL check that each scheduled job wrote its completion line within its window: the daily cleanup (`privacy.expired_data_deleted`), the email reminders (`reminders.run_completed`) and the push reminders (`reminders.push_run_completed`) within 26 hours, and the hourly file backup (`backup.files_backed_up`) within 3 hours. The file backup SHALL write that line on every run, also when it had nothing to copy. Only a line from a scheduled run of the job's own Worker SHALL count: `kotivalo-backup` for the file backup, `kotivalo` for the others, and never a line from a request such as the browser's through `/api/log`. A job without its line in its window SHALL fail its own check.

**No Playwright test:** the monitor runs in GitHub Actions against production, and the jobs are Cron Triggers; Vitest covers both.

#### Scenario: A daily job within its window passes
- **WHEN** it is 2026-12-22 05:00 UTC and `reminders.run_completed` was last written at 2026-12-21 03:01 UTC
- **THEN** the email reminders check passes

#### Scenario: A daily job past its window fails
- **WHEN** it is 2026-12-22 12:01 UTC and `reminders.push_run_completed` was last written at 2026-12-21 10:00 UTC
- **THEN** the push reminders check fails, naming the event and its 26-hour window

#### Scenario: The file backup has not run for 3 hours
- **WHEN** it is 2026-12-22 14:00 UTC and `backup.files_backed_up` was last written at 2026-12-22 10:30 UTC
- **THEN** the file backup check fails

#### Scenario: A completion line from elsewhere does not count
- **WHEN** it is 2026-12-22 05:00 UTC, `reminders.run_completed` was last written by a scheduled run at 2026-12-20 03:01 UTC, and at 04:59 UTC the browser sent `reminders.run_completed` to `/api/log` and `kotivalo` wrote `backup.files_backed_up`
- **THEN** the email reminders and the file backup checks fail

#### Scenario: A file run with nothing to copy still logs its line
- **WHEN** the backup Worker's hourly run finds no new, deleted or expired files
- **THEN** it logs `backup.files_backed_up` with `copied: 0`, `marked: 0`, `unmarked: 0`, `purged: 0` and `pending: 0`

### Requirement: Alerting when the database backup is missing
Every hour the monitor SHALL list the dumps `d1/` in the bucket `kotivalo-backups` (EU jurisdiction) through R2's S3 API. The check SHALL fail when the newest dump was written more than 26 hours ago, when there is none, or when the newest one is empty.

**No Playwright test:** the monitor runs in GitHub Actions against production; Vitest covers it over fake responses.

#### Scenario: Last night's dump passes
- **WHEN** it is 2026-12-22 09:00 UTC and the newest dump is `d1/2026-12-22.sql`, 412 KB, written at 01:00 UTC
- **THEN** the database backup check passes

#### Scenario: A dump older than 26 hours fails
- **WHEN** it is 2026-12-22 04:00 UTC and the newest dump is `d1/2026-12-21.sql`, written at 2026-12-21 01:00 UTC
- **THEN** the database backup check fails, naming `d1/2026-12-21.sql` and its age, 27 hours

#### Scenario: An empty dump fails
- **WHEN** the newest dump `d1/2026-12-22.sql` was written 2 hours ago and is 0 bytes
- **THEN** the database backup check fails, naming the empty dump

### Requirement: Alerting when a check cannot run
When a check cannot get an answer (the Cloudflare API answers 401, 403, 429 or 5xx, the request fails, or the site answers with a bot check), the monitor SHALL treat it as a failure of its own kind, "the monitor cannot check <check>", and SHALL NOT treat it as that check passing or failing.

**No Playwright test:** the monitor runs in GitHub Actions; Vitest covers it over fake responses.

#### Scenario: A refused token is reported, not taken as healthy
- **WHEN** the Workers Observability query API answers 403 to the errors query
- **THEN** the monitor reports that it cannot check the errors, with status 403, and leaves an open errors alert open

#### Scenario: One check that cannot run does not stop the others
- **WHEN** the R2 listing fails with a network error and the site answers 200
- **THEN** the monitor reports that it cannot check the database backup, and the site, errors and scheduled job checks run as usual

### Requirement: One alert issue per failure until it recovers
Each kind of failure (the site, the errors, each scheduled job, the database backup, and each check that cannot run) SHALL have at most one open GitHub issue labelled `alert` in this repository, found by a marker in its body. A failure without an open issue SHALL open one; a failure with one SHALL update its body and add no comment; a passing check with an open issue SHALL comment that it recovered, with the time, and close it. A check that could not run SHALL leave its own check's issue as it is. The run SHALL end as failed when it opened an issue or when a new Worker and event pair joined the open errors issue, so that GitHub emails the workflow's author, and SHALL succeed otherwise.

**No Playwright test:** the monitor runs in GitHub Actions against GitHub's issues; Vitest covers the decision as a pure function.

#### Scenario: A new failure opens an issue and fails the run
- **WHEN** the site check fails and no open `alert` issue has the site's marker
- **THEN** the monitor opens one issue for the site and the run ends as failed

#### Scenario: A lasting failure updates its issue quietly
- **WHEN** the site check fails for the second hour and its issue is open
- **THEN** the monitor updates that issue's body with the latest check time, adds no comment, and the run succeeds

#### Scenario: A recovered check closes its issue
- **WHEN** the database backup check passes and its issue is open
- **THEN** the monitor comments that it recovered, with the time in UTC, closes the issue, and the run succeeds

#### Scenario: A new event in the open errors issue fails the run
- **WHEN** the errors issue is open listing `kotivalo` `reminders.push_run_failed`, and the errors check now also finds `kotivalo` `exception`
- **THEN** the monitor updates the issue's body with both rows and the run ends as failed

#### Scenario: A check that cannot run keeps its check's issue as it is
- **WHEN** the errors issue is open and the errors check cannot run
- **THEN** the errors issue stays open and unchanged, and the issue that the monitor cannot check the errors is opened

### Requirement: Alert issues hold no personal data
The repository is public, so an alert issue's title, body and comments SHALL hold only the check's name, Worker names, event names or outcomes, counts, HTTP statuses, object keys of dumps, times and links to the Cloudflare dashboard. They SHALL NOT hold log messages, error texts, trace ids, user ids, email addresses or response bodies.

**No Playwright test:** the monitor runs in GitHub Actions; Vitest checks the rendered issues.

#### Scenario: An API error's text stays out of the issue
- **WHEN** the query API answers 500 with a body whose message contains `user 4f1c… not found`
- **THEN** the issue that the monitor cannot check the errors names status 500 and no text from the body

#### Scenario: The errors issue lists only names and counts
- **WHEN** the errors check fails with `kotivalo` `reminders.push_run_failed` 3
- **THEN** the issue's body is a table of Worker, event and count, with a link to the Worker's Issues page in the Cloudflare dashboard, and nothing else from the logs

### Requirement: Trying an alert by hand
The monitor SHALL run on a schedule and by hand (`workflow_dispatch`). By hand it SHALL take an input `simulate` naming one check (`site`, `errors`, `database-backup` or a job). That check's result SHALL then be a failure marked as simulated, while every other check runs as usual, so that opening the issue, the failed run and the email can be tried in production. A scheduled run SHALL simulate nothing.

**No Playwright test:** the monitor runs in GitHub Actions; Vitest covers it.

#### Scenario: A simulated failure opens its issue
- **WHEN** the monitor runs by hand with `simulate` set to `database-backup` and the newest dump is 3 hours old
- **THEN** the database backup check fails, marked as simulated in the issue's body, the issue is opened and the run ends as failed

#### Scenario: The next run without the input closes it
- **WHEN** the database backup issue was opened by a simulated failure and the next run has no `simulate` input and a dump 4 hours old
- **THEN** the monitor comments that it recovered and closes the issue

